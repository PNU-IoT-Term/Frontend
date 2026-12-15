/**
 * 레포 페이지 API.
 *
 * 개념
 * - GitHub 레포: 연동한 GitHub 계정이 접근할 수 있는 레포 (백엔드가 GitHub에서 조회)
 * - 레포 페이지: 레포에 붙이는 아이콘·설명·개발 환경. 백엔드에 없어서 이 브라우저(localStorage)에만 저장
 * - 워크스페이스: 사용자가 고른 레포 페이지 목록 (사이드바에 표시). 역시 localStorage
 *
 *   GET /api/v1/github/repos                     → listGithubRepos, listMyRepos
 *   GET /api/v1/github/repos/:owner/:name/items  → getRepoItems (Issue + PR)
 * 둘 다 최근 수정순 최대 100개. 연동이 없거나 만료되면 401 (err.status로 구분).
 */
import { accountKey } from './auth.js';

async function request(path) {
  const res = await fetch(`/api/v1/github${path}`);
  if (!res.ok) {
    const err = new Error(
      res.status === 401
        ? 'GitHub 연동이 만료됐어요. 설정에서 다시 연동해 주세요.'
        : `GitHub에서 불러오지 못했어요. (${res.status})`,
    );
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// ── localStorage 헬퍼 ─────────────────────────────────────────
const PAGES_KEY = 'mock_repo_pages'; // 사용자가 만든 레포 페이지 (이 브라우저의 모든 계정이 공유)
const workspaceKey = (user) => `workspace_repos:${accountKey(user)}`;

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('브라우저 저장이 차단되어 저장하지 못했어요.');
  }
}

// ── 내부 조회 ────────────────────────────────────────────────
const allPages = () => readJSON(PAGES_KEY, []);
const findPage = (id) => allPages().find((p) => p.id === id);

const readWorkspace = (user) => readJSON(workspaceKey(user), []);
const writeWorkspace = (user, ids) => writeJSON(workspaceKey(user), ids);

// ── 공개 API ─────────────────────────────────────────────────

/** 내 GitHub 레포 목록과 각 레포의 페이지 상태 */
export async function listGithubRepos(user) {
  const repos = await request('/repos');
  const workspace = readWorkspace(user);
  return repos.map((repo) => {
    const [owner, name] = repo.id.split('/');
    const page = findPage(repo.id);
    return {
      ...repo,
      owner,
      name,
      hasPage: !!page,
      emoji: page?.emoji,
      inWorkspace: workspace.includes(repo.id),
    };
  });
}

/** 내 워크스페이스의 레포 페이지 (GitHub에서 접근할 수 없는 레포는 제외) */
export async function listMyRepos(user) {
  const workspace = readWorkspace(user);
  if (workspace.length === 0) return [];
  const repos = await request('/repos');
  return workspace.flatMap((id) => {
    const repo = repos.find((r) => r.id === id);
    const page = findPage(id);
    if (!repo || !page) return [];
    return [{ ...page, language: repo.language, url: `https://github.com/${id}` }];
  });
}

/** 이미 만들어진 페이지를 내 워크스페이스에 추가 */
export async function addToWorkspace(user, id) {
  if (!findPage(id)) throw new Error('아직 페이지가 없는 레포예요. 먼저 페이지를 만들어 주세요.');
  const ws = readWorkspace(user);
  if (!ws.includes(id)) writeWorkspace(user, [...ws, id]);
}

/** 내 워크스페이스에서만 제거 (페이지는 그대로 남음) */
export async function removeFromWorkspace(user, id) {
  writeWorkspace(
    user,
    readWorkspace(user).filter((x) => x !== id),
  );
}

/** 페이지가 없는 레포에 새 페이지를 만들고 내 워크스페이스에 추가 */
export async function createRepoPage(user, id, { emoji, description, env }) {
  if (!findPage(id)) {
    const [owner, name] = id.split('/');
    const page = { id, owner, name, emoji, description: description.trim(), env };
    writeJSON(PAGES_KEY, [...allPages(), page]);
  }
  await addToWorkspace(user, id);
}

/** 레포의 Issue와 PR (최근 수정순) */
export async function getRepoItems(id) {
  return request(`/repos/${id}/items`);
}
