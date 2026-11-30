/**
 * 인증 API (임시 목업).
 * 백엔드가 준비되면 각 함수 내부만 실제 요청으로 교체하면 됩니다.
 *   - GitHub: window.location.href = `${API_BASE}/oauth2/authorization/github` 형태로 리다이렉트
 *   - 이메일 로그인: fetch(`${API_BASE}/auth/login`, { method: 'POST', body: ... })
 *   - 회원가입: fetch(`${API_BASE}/auth/signup`, { method: 'POST', body: ... })
 */

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

// 개발용 테스트 계정 (백엔드 연동 시 삭제)
// 아이디가 이메일 형식이 아니므로 LoginPage의 이메일 형식 검사에서 예외 처리됨
export const TEST_ACCOUNT = {
  email: 'test',
  password: 'qwer1234',
  name: '테스트 사용자',
};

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

const allUsers = () => [TEST_ACCOUNT, ...loadRegisteredUsers()];
const sameEmail = (a, b) => a.toLowerCase() === b.toLowerCase();

export async function loginWithGithub() {
  await delay(600);
  return { name: 'GitHub 사용자', provider: 'github' };
}

export async function loginWithEmail({ email, password }) {
  await delay(600);
  const found = allUsers().find((u) => sameEmail(u.email, email) && u.password === password);
  if (!found) {
    throw new Error('이메일 또는 비밀번호가 올바르지 않습니다.');
  }
  return { name: found.name, email: found.email, provider: 'email' };
}

export async function signupWithEmail({ name, email, password }) {
  await delay(600);
  if (allUsers().some((u) => sameEmail(u.email, email))) {
    const err = new Error('이미 가입된 이메일입니다.');
    err.field = 'email';
    throw err;
  }
  saveRegisteredUsers([...loadRegisteredUsers(), { name, email, password }]);
  return { name, email, provider: 'email' };
}
