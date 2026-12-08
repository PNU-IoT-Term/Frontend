/**
 * 인증 API (임시 목업).
 * 백엔드가 준비되면 각 함수 내부만 실제 요청으로 교체하면 됩니다.
 *   - GitHub: window.location.href = `${API_BASE}/oauth2/authorization/github` 형태로 리다이렉트
 *   - 이메일 로그인: fetch(`${API_BASE}/auth/login`, { method: 'POST', body: ... })
 *   - 회원가입: fetch(`${API_BASE}/auth/signup`, { method: 'POST', body: ... })
 *   - 프로필 수정: PATCH /me
 *   - GitHub 연결/해제: GET /oauth2/authorization/github (연결), DELETE /me/github (해제)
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

export async function loginWithGithub() {
  await delay(600);
  return withOverrides({
    name: 'GitHub 사용자',
    github: 'github-user',
    role: 'member',
    provider: 'github',
  });
}

export async function loginWithEmail({ email, password }) {
  await delay(600);
  const found = allUsers().find((u) => sameEmail(u.email, email) && u.password === password);
  if (!found) {
    throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
  }
  return withOverrides({
    name: found.name,
    email: found.email,
    github: found.github ?? null,
    role: found.role ?? 'member',
    provider: 'email',
  });
}

export async function updateProfile(user, { name }) {
  await delay(400);
  saveOverride(accountKey(user), { name });
  return { ...user, name };
}

export async function connectGithub(user) {
  await delay(600);
  // 목업: 실제로는 GitHub OAuth 화면으로 이동했다가 돌아옴
  // 테스트 계정은 원래 연동돼 있던 test-dev로 다시 연결 (예제 레포가 이 계정에 묶여 있음)
  const github =
    user.email === TEST_ACCOUNT.email
      ? TEST_ACCOUNT.github
      : `${(user.email ?? 'user').split('@')[0]}-gh`;
  saveOverride(accountKey(user), { github });
  return { ...user, github };
}

export async function disconnectGithub(user) {
  await delay(400);
  if (user.provider === 'github') {
    throw new Error('GitHub로 가입한 계정은 연동을 해제할 수 없어요.');
  }
  saveOverride(accountKey(user), { github: null });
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
