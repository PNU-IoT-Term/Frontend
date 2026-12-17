/**
 * 레포 페이지 API.
 *
 * 개념
 * - GitHub 레포: 연동한 GitHub 계정이 접근할 수 있는 레포 (백엔드가 GitHub에서 조회)
 * - 레포 페이지: 레포에 붙이는 아이콘·설명·개발 환경. 팀 전체가 공유
 * - 워크스페이스: GitHub 계정별로 고른 레포 페이지 목록 (사이드바에 표시)
 *
 *   GET    /api/v1/github/repos                     → listGithubRepos, listMyRepos
 *   GET    /api/v1/github/repos/:owner/:name/items  → getRepoItems (Issue + PR)
 *   GET    /api/v1/repo-pages                       → listGithubRepos
 *   POST   /api/v1/repo-pages                       → createRepoPage
 *   GET    /api/v1/workspace/repos                  → listGithubRepos, listMyRepos
 *   PUT    /api/v1/workspace/repos/:owner/:name     → addToWorkspace, createRepoPage
 *   DELETE /api/v1/workspace/repos/:owner/:name     → removeFromWorkspace
 * GitHub 조회는 최근 수정순 최대 100개. GitHub 연동이 없거나 만료되면 모두 401 (err.status로 구분).
 */

const MESSAGES = {
  400: '입력한 내용을 저장할 수 없어요. 개발 환경은 20개까지, 하나에 50자까지 쓸 수 있어요.',
  401: 'GitHub 연동이 만료됐어요. 설정에서 다시 연동해 주세요.',
  502: 'GitHub에서 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
};

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/v1${path}`, {
    method,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!res.ok) {
    const err = new Error(MESSAGES[res.status] ?? `요청에 실패했어요. (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

// GitHub처럼 레포 이름은 대소문자를 구분하지 않고 비교
const byId = (list) => new Map(list.map((x) => [x.id.toLowerCase(), x]));

/** 내 GitHub 레포 목록과 각 레포의 페이지 상태 */
export async function listGithubRepos() {
  const [repos, pages, workspace] = await Promise.all([
    request('/github/repos'),
    request('/repo-pages').then(byId),
    request('/workspace/repos').then(byId),
  ]);
  return repos.map((repo) => {
    const [owner, name] = repo.id.split('/');
    const key = repo.id.toLowerCase();
    const page = pages.get(key);
    return { ...repo, owner, name, hasPage: !!page, emoji: page?.emoji, inWorkspace: workspace.has(key) };
  });
}

/** 내 워크스페이스의 레포 페이지 (GitHub에서 접근할 수 없는 레포는 제외) */
export async function listMyRepos() {
  const [repos, workspace] = await Promise.all([
    request('/github/repos').then(byId),
    request('/workspace/repos'),
  ]);
  return workspace.flatMap((page) => {
    const repo = repos.get(page.id.toLowerCase());
    return repo ? [{ ...page, language: repo.language, url: `https://github.com/${page.id}` }] : [];
  });
}

/** 이미 만들어진 페이지를 내 워크스페이스에 추가 */
export async function addToWorkspace(id) {
  await request(`/workspace/repos/${id}`, { method: 'PUT' });
}

/** 내 워크스페이스에서만 제거 (페이지는 그대로 남음) */
export async function removeFromWorkspace(id) {
  await request(`/workspace/repos/${id}`, { method: 'DELETE' });
}

/** 페이지가 없는 레포에 새 페이지를 만들고 내 워크스페이스에 추가 */
export async function createRepoPage(id, { emoji, description, env }) {
  try {
    await request('/repo-pages', { method: 'POST', body: { id, emoji, description, env } });
  } catch (err) {
    if (err.status !== 409) throw err; // 그사이 다른 팀원이 만들었으면 그 페이지를 추가
  }
  await addToWorkspace(id);
}

/** 레포의 Issue와 PR (최근 수정순) */
export async function getRepoItems(id) {
  return request(`/github/repos/${id}/items`);
}
