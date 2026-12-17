/**
 * 인증 API. 로그인 상태는 백엔드가 발급하는 HttpOnly 쿠키(auth_token)에 있어서 JS로는 읽을 수 없고,
 * 지금 누구로 로그인했는지는 /auth/me로 확인한다.
 *   GET    /api/v1/auth/me         → fetchCurrentUser
 *   PATCH  /api/v1/auth/me         → updateProfile
 *   POST   /api/v1/auth/login      → loginWithEmail
 *   POST   /api/v1/auth/signup     → signupWithEmail
 *   POST   /api/v1/auth/logout     → logout
 *   GET    /api/v1/github/login    → loginWithGithub, connectGithub (GitHub 동의 화면으로 이동)
 *   GET    /api/v1/github/me       → 연동된 GitHub login
 *   DELETE /api/v1/github/session  → disconnectGithub, logout
 * OAuth는 로그인과 연동이 같은 경로를 쓴다. 로그인하지 않았으면 백엔드가 GitHub 계정으로 로그인시켜 /mypage로,
 * 이미 로그인했으면 연동만 하고 /mypage/settings로 돌려보낸다 (실패 시 /mypage/settings?github=error).
 *
 * 화면에서 쓰는 사용자 형태: { name, email, role: 'member'|'admin', provider: 'email'|'github', github }
 */

const GITHUB_SESSION_URL = '/api/v1/github/session';

// messages: 상태 코드별 안내 문구 (백엔드 메시지는 영어라 그대로 보여 주지 않음)
async function request(path, { method = 'GET', body, messages = {}, signal } = {}) {
  const res = await fetch(`/api/v1/auth${path}`, {
    method,
    signal,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!res.ok) {
    const err = new Error(messages[res.status] ?? `요청에 실패했어요. (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

// 이 브라우저에 연동된 GitHub login. 연동이 없거나 확인할 수 없으면 null
async function fetchGithubLogin() {
  try {
    const res = await fetch('/api/v1/github/me');
    return res.ok ? (await res.json()).login : null;
  } catch {
    return null;
  }
}

const toUser = async ({ name, email, role, provider }) => ({
  name,
  email: provider === 'github' ? null : email, // GitHub 계정은 이메일 자리에 내부 식별자가 들어 있음
  role,
  provider,
  github: await fetchGithubLogin(),
});

/** 쿠키로 로그인된 사용자. 로그인 상태가 아니면 null */
export async function fetchCurrentUser() {
  try {
    return await toUser(await request('/me', { signal: AbortSignal.timeout(5000) }));
  } catch (err) {
    if (err.status === 401) return null;
    throw err;
  }
}

export async function loginWithEmail({ email, password }) {
  const messages = { 401: '이메일 또는 비밀번호가 올바르지 않습니다.' };
  return toUser(await request('/login', { method: 'POST', body: { email, password }, messages }));
}

export async function signupWithEmail({ name, email, password }) {
  const messages = { 400: '입력한 내용을 다시 확인해 주세요.', 409: '이미 가입된 이메일입니다.' };
  try {
    return await toUser(await request('/signup', { method: 'POST', body: { name, email, password }, messages }));
  } catch (err) {
    if (err.status === 409) err.field = 'email';
    throw err;
  }
}

export async function updateProfile(user, { name }) {
  const messages = {
    400: '사용할 수 없는 이름이에요.',
    401: '로그인이 만료됐어요. 다시 로그인해 주세요.',
  };
  const updated = await request('/me', { method: 'PATCH', body: { name }, messages });
  return { ...user, name: updated.name };
}

/** 로그아웃. 이 브라우저의 GitHub 연동도 함께 끊음 (연동 해제 실패는 무시) */
export async function logout() {
  await request('/logout', { method: 'POST' });
  await fetch(GITHUB_SESSION_URL, { method: 'DELETE' }).catch(() => {});
}

// 페이지 전체가 GitHub로 이동하므로 끝나지 않는 Promise를 돌려줌 (버튼은 "이동 중" 상태로 남음)
export function connectGithub() {
  window.location.assign('/api/v1/github/login');
  return new Promise(() => {});
}

export const loginWithGithub = connectGithub;

export async function disconnectGithub(user) {
  const res = await fetch(GITHUB_SESSION_URL, { method: 'DELETE' });
  if (!res.ok) throw new Error(`연동 해제에 실패했어요. (${res.status})`);
  return { ...user, github: null };
}

// 관리자 여부. 프론트 표시용일 뿐이고 실제 권한은 로깅 백엔드가 JWT의 role로 확인함
export const isAdmin = (user) => user?.role === 'admin';
