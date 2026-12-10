/**
 * 인증 API. GitHub 연동만 백엔드를 쓰고, 이메일 로그인·회원가입·프로필은 아직 목업.
 *   GET    /api/v1/github/login    → loginWithGithub, connectGithub (GitHub 동의 화면으로 이동)
 *   GET    /api/v1/github/me       → fetchGithubLogin
 *   DELETE /api/v1/github/session  → disconnectGithub, endGithubSession
 * 백엔드가 OAuth를 마치면 /mypage/settings로 돌아온다 (실패 시 ?github=error).
 */

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// 개발용 테스트 계정 (백엔드 연동 시 삭제)
// 아이디가 이메일 형식이 아니므로 LoginPage의 이메일 형식 검사에서 예외 처리됨
export const TEST_ACCOUNT = {
  email: 'test',
  password: 'qwer1234',
  name: '테스트 사용자',
  github: 'test-dev', // GitHub 연동된 상태로 시작 (예제 레포가 보이도록)
  role: 'member',
};

// 개발용 관리자 계정 (백엔드 연동 시 삭제). 관리자 페이지(/admin) 접근 가능
export const ADMIN_ACCOUNT = {
  email: 'admin',
  password: 'qwer1234',
  name: '관리자',
  github: null,
  role: 'admin',
};

// 이메일 형식이 아닌 개발용 아이디 (로그인 화면의 이메일 형식 검사에서 예외)
export const DEV_ACCOUNTS = [TEST_ACCOUNT, ADMIN_ACCOUNT];

// 목업 회원가입으로 만든 계정은 이 브라우저의 localStorage에만 저장됨
const USERS_KEY = 'mock_users';

function loadRegisteredUsers() {
  try {
    return JSON.parse(localStorage.getItem(USERS_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveRegisteredUsers(users) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    /* 저장 실패 시 이번 세션에서만 유효 */
  }
}

const allUsers = () => [...DEV_ACCOUNTS, ...loadRegisteredUsers()];
const sameEmail = (a, b) => a.toLowerCase() === b.toLowerCase();

// 설정 화면에서 바꾼 값(이름, GitHub 연동)을 계정별로 저장해 다시 로그인해도 유지
const OVERRIDES_KEY = 'mock_account_overrides';

export const accountKey = (user) => user?.email ?? user?.github ?? user?.name;

function loadOverrides() {
  try {
    return JSON.parse(localStorage.getItem(OVERRIDES_KEY)) ?? {};
  } catch {
    return {};
  }
}

function saveOverride(key, patch) {
  const all = loadOverrides();
  all[key] = { ...all[key], ...patch };
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    /* 저장 실패 시 이번 세션에서만 유효 */
  }
}

const withOverrides = (user) => ({ ...user, ...loadOverrides()[accountKey(user)] });

const GITHUB_SESSION_URL = '/api/v1/github/session';

// 페이지 전체가 GitHub로 이동하므로 끝나지 않는 Promise를 돌려줌 (버튼은 "이동 중" 상태로 남음)
function goToGithubLogin() {
  window.location.assign('/api/v1/github/login');
  return new Promise(() => {});
}

/**
 * 백엔드 세션에 연동된 GitHub login.
 * 미연동이면 null. 백엔드에 GitHub 기능이 없거나(404) 응답이 없으면 undefined → 호출부는 기존 값을 유지
 */
export async function fetchGithubLogin() {
  try {
    const res = await fetch('/api/v1/github/me');
    if (res.status === 401) return null;
    if (!res.ok) return undefined;
    return (await res.json()).login;
  } catch {
    return undefined;
  }
}

// 앱 로그아웃 시 이 브라우저의 GitHub 세션도 끊음. 실패해도 로그아웃은 진행
export async function endGithubSession() {
  try {
    await fetch(GITHUB_SESSION_URL, { method: 'DELETE' });
  } catch {
    /* 무시 */
  }
}

export const loginWithGithub = goToGithubLogin;

export async function loginWithEmail({ email, password }) {
  await delay(600);
  const found = allUsers().find((u) => sameEmail(u.email, email) && u.password === password);
  if (!found) {
    throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
  }
  const user = withOverrides({
    name: found.name,
    email: found.email,
    github: found.github ?? null,
    role: found.role ?? 'member',
    provider: 'email',
  });
  // 백엔드 GitHub 세션이 있으면 그 값이 우선
  const github = await fetchGithubLogin();
  return github === undefined ? user : { ...user, github };
}

export async function updateProfile(user, { name }) {
  await delay(400);
  saveOverride(accountKey(user), { name });
  return { ...user, name };
}

export const connectGithub = goToGithubLogin;

export async function disconnectGithub(user) {
  if (user.provider === 'github') {
    throw new Error('GitHub로 가입한 계정은 연동을 해제할 수 없어요.');
  }
  const res = await fetch(GITHUB_SESSION_URL, { method: 'DELETE' });
  if (!res.ok) throw new Error(`연동 해제에 실패했어요. (${res.status})`);
  return { ...user, github: null };
}

export async function signupWithEmail({ name, email, password }) {
  await delay(600);
  if (allUsers().some((u) => sameEmail(u.email, email))) {
    const err = new Error('이미 가입된 이메일입니다.');
    err.field = 'email';
    throw err;
  }
  saveRegisteredUsers([...loadRegisteredUsers(), { name, email, password }]);
  return { name, email, github: null, role: 'member', provider: 'email' };
}

// 관리자 여부. 프론트 표시용일 뿐이고 실제 권한 확인은 백엔드에서 해야 함
export const isAdmin = (user) => user?.role === 'admin';
