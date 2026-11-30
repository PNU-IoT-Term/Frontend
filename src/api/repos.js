/**
 * 레포 페이지 API (임시 목업).
 *
 * 개념
 * - GitHub 레포: 사용자가 GitHub에서 소속된 레포 (연동한 GitHub 계정 기준)
 * - 레포 페이지: 플랫폼에 만들어진 레포별 페이지. 레포당 하나이고 팀원이 함께 씀
 * - 워크스페이스: 사용자가 고른 레포 페이지 목록 (사이드바에 표시)
 *
 * 실제 연동 시 각 함수 내부를 백엔드 호출로 교체:
 *   GET    /me/github/repos               → listGithubRepos   (내 GitHub 레포 + 페이지 상태)
 *   GET    /me/workspace/repos            → listMyRepos       (내 워크스페이스)
 *   POST   /me/workspace/repos            → addToWorkspace    (이미 있는 페이지 추가)
 *   DELETE /me/workspace/repos/:owner/:name → removeFromWorkspace
 *   POST   /repos                         → createRepoPage    (페이지 생성 + 워크스페이스 추가)
 *   GET    /repos/:owner/:name/items      → getRepoItems      (PR/Issue 정리 내용)
 *   GET    /repos/:owner/:name/members    → getRepoMembers    (GitHub 레포 참여자)
 */
import {
  REPO_PAGES,
  REPO_ITEMS,
  REPO_MEMBERS,
  GITHUB_USER_REPOS,
  GITHUB_REPOS,
  WORKSPACE_SEED,
} from '../data/mockRepos.js';
import { accountKey } from './auth.js';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

// ── localStorage 헬퍼 ─────────────────────────────────────────
const PAGES_KEY = 'mock_repo_pages'; // 사용자가 만든 레포 페이지 (모든 계정이 공유)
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
const allPages = () => [...REPO_PAGES, ...readJSON(PAGES_KEY, [])];
const findPage = (id) => allPages().find((p) => p.id === id);

const githubRepoIds = (user) => (user?.github ? (GITHUB_USER_REPOS[user.github] ?? []) : []);

function readWorkspace(user) {
  // 저장된 적이 없으면 기본값(테스트 계정용 시드)으로 시작
  return readJSON(workspaceKey(user), null) ?? WORKSPACE_SEED[accountKey(user)] ?? [];
}

const writeWorkspace = (user, ids) => writeJSON(workspaceKey(user), ids);

function assertMember(user, id) {
  if (!githubRepoIds(user).includes(id)) {
    throw new Error('GitHub에서 소속된 레포만 추가할 수 있어요.');
  }
}

const withCounts = (page) => {
  const items = REPO_ITEMS[page.id] ?? [];
  return {
    ...page,
    prCount: items.filter((i) => i.type === 'pr').length,
    issueCount: items.filter((i) => i.type === 'issue').length,
    members: (REPO_MEMBERS[page.id] ?? []).length,
    url: `https://github.com/${page.id}`,
  };
};

// ── 공개 API ─────────────────────────────────────────────────

/** 내 GitHub 레포 목록과 각 레포의 페이지 상태 */
export async function listGithubRepos(user) {
  await delay();
  const workspace = readWorkspace(user);
  return githubRepoIds(user).map((id) => {
    const [owner, name] = id.split('/');
    const page = findPage(id);
    return {
      id,
      owner,
      name,
      ...GITHUB_REPOS[id],
      hasPage: !!page,
      emoji: page?.emoji,
      inWorkspace: workspace.includes(id),
    };
  });
}

/** 내 워크스페이스의 레포 페이지 (GitHub 소속이 아닌 레포는 제외) */
export async function listMyRepos(user) {
  await delay();
  const mine = githubRepoIds(user);
  return readWorkspace(user)
    .filter((id) => mine.includes(id))
    .map(findPage)
    .filter(Boolean)
    .map(withCounts);
}

/** 이미 만들어진 페이지를 내 워크스페이스에 추가 */
export async function addToWorkspace(user, id) {
  await delay();
  assertMember(user, id);
  if (!findPage(id)) throw new Error('아직 페이지가 없는 레포예요. 먼저 페이지를 만들어 주세요.');
  const ws = readWorkspace(user);
  if (!ws.includes(id)) writeWorkspace(user, [...ws, id]);
}

/** 내 워크스페이스에서만 제거 (페이지와 글은 그대로 남음) */
export async function removeFromWorkspace(user, id) {
  await delay();
  writeWorkspace(
    user,
    readWorkspace(user).filter((x) => x !== id),
  );
}

/** 페이지가 없는 레포에 새 페이지를 만들고 내 워크스페이스에 추가 */
export async function createRepoPage(user, id, { emoji, description, env }) {
  await delay(500);
  assertMember(user, id);
  if (findPage(id)) {
    // 그 사이 다른 팀원이 먼저 만든 경우: 새로 만들지 않고 추가만
    await addToWorkspace(user, id);
    return { created: false };
  }
  const [owner, name] = id.split('/');
  const page = {
    id,
    owner,
    name,
    emoji,
    description: description.trim(),
    language: GITHUB_REPOS[id]?.language ?? '',
    env,
    createdBy: user.github,
  };
  writeJSON(PAGES_KEY, [...readJSON(PAGES_KEY, []), page]);
  const ws = readWorkspace(user);
  if (!ws.includes(id)) writeWorkspace(user, [...ws, id]);
  return { created: true };
}

export async function getRepoItems(id) {
  await delay();
  const repoUrl = `https://github.com/${id}`;
  return (REPO_ITEMS[id] ?? []).map((item) => ({
    ...item,
    url: `${repoUrl}/${item.type === 'pr' ? 'pull' : 'issues'}/${item.number}`,
  }));
}

export async function getRepoMembers(id) {
  await delay();
  return REPO_MEMBERS[id] ?? [];
}
