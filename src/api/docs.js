/**
 * 레포 페이지 직접 작성 글 API (임시 목업).
 * 실제 연동 시 각 함수 내부를 백엔드 호출로 교체:
 *   GET    /repos/:owner/:name/docs        → listDocs
 *   GET    /repos/:owner/:name/docs/:id    → getDoc
 *   POST   /repos/:owner/:name/docs        → createDoc
 *   PATCH  /repos/:owner/:name/docs/:id    → updateDoc
 *   DELETE /repos/:owner/:name/docs/:id    → deleteDoc
 *
 * 목업에서는 레포별로 이 브라우저의 localStorage에 저장된다.
 * (같은 브라우저의 다른 계정에게도 보이므로 '팀 공유'처럼 동작)
 */
import { accountKey } from './auth.js';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const storeKey = (repoId) => `repo_docs:${repoId}`;
// 로컬 날짜(YYYY-MM-DD). toISOString은 UTC라 한국 시간 오전 9시 전에는 전날로 찍힘
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function read(repoId) {
  try {
    return JSON.parse(localStorage.getItem(storeKey(repoId))) ?? [];
  } catch {
    return [];
  }
}

function write(repoId, docs) {
  try {
    localStorage.setItem(storeKey(repoId), JSON.stringify(docs));
  } catch {
    throw new Error('저장 공간이 부족하거나 브라우저 저장이 차단되어 저장하지 못했어요.');
  }
}

// 편집 가능한 필드만 골라냄
const pickFields = ({ title, state, env, related, summary, body }) => ({
  title: title.trim(),
  state,
  env,
  related,
  summary: {
    problem: summary.problem.trim(),
    cause: summary.cause.trim(),
    solution: summary.solution.trim(),
  },
  body: body.trim(),
});

export async function listDocs(repoId) {
  await delay();
  return read(repoId);
}

export async function getDoc(repoId, id) {
  await delay(150);
  return read(repoId).find((d) => d.id === id) ?? null;
}

export async function createDoc(repoId, user, fields) {
  await delay();
  const doc = {
    id: newId(),
    ...pickFields(fields),
    author: user.name,
    authorKey: accountKey(user),
    authorGithub: user.github ?? null,
    createdAt: today(),
    updatedAt: today(),
  };
  write(repoId, [doc, ...read(repoId)]);
  return doc;
}

export async function updateDoc(repoId, user, id, fields) {
  await delay();
  const docs = read(repoId);
  const idx = docs.findIndex((d) => d.id === id);
  if (idx < 0) throw new Error('글을 찾을 수 없어요.');
  if (docs[idx].authorKey !== accountKey(user)) throw new Error('작성자만 수정할 수 있어요.');
  docs[idx] = { ...docs[idx], ...pickFields(fields), updatedAt: today() };
  write(repoId, docs);
  return docs[idx];
}

export async function deleteDoc(repoId, user, id) {
  await delay();
  const docs = read(repoId);
  const doc = docs.find((d) => d.id === id);
  if (!doc) return;
  if (doc.authorKey !== accountKey(user)) throw new Error('작성자만 삭제할 수 있어요.');
  write(
    repoId,
    docs.filter((d) => d.id !== id),
  );
}
