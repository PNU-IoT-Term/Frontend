/**
 * 레포 페이지 API (임시 목업).
 * 레포 페이지는 사용자가 GitHub에서 참여 중인 레포를 대상으로만 제공된다.
 * 실제 연동 시 각 함수 내부를 백엔드 호출로 교체:
 *   GET /me/repos                  → listMyRepos   (GitHub 연동으로 가져온 내 레포)
 *   GET /repos/:owner/:name/items  → getRepoItems  (PR/Issue 정리 내용)
 *   GET /repos/:owner/:name/members → getRepoMembers (GitHub 레포 참여자)
 */
import { REPO_PAGES, REPO_ITEMS, USER_REPOS, REPO_MEMBERS } from '../data/mockRepos.js';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const withCounts = (repo) => {
  const items = REPO_ITEMS[repo.id] ?? [];
  return {
    ...repo,
    prCount: items.filter((i) => i.type === 'pr').length,
    issueCount: items.filter((i) => i.type === 'issue').length,
    members: (REPO_MEMBERS[repo.id] ?? []).length,
    url: `https://github.com/${repo.id}`,
  };
};

export async function listMyRepos(userKey) {
  await delay();
  const ids = USER_REPOS[userKey] ?? [];
  return ids
    .map((id) => REPO_PAGES.find((r) => r.id === id))
    .filter(Boolean)
    .map(withCounts);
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
