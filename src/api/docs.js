/**
 * 해결 기록 API (임시 목업). 기록은 레포에 속하지 않고 단체 전체가 함께 본다.
 * 실제 연동 시 각 함수 내부를 백엔드 호출로 교체:
 *   GET    /api/v1/documents?tags=a,b → listDocs(tags)  (모든 태그를 가진 글만, AND)
 *   GET    /api/v1/documents/:id   → getDoc
 *   POST   /api/v1/documents       → createDoc
 *   PUT    /api/v1/documents/:id   → updateDoc
 *   DELETE /api/v1/documents/:id   → deleteDoc
 *   GET    /api/v1/tags            → listTags
 *
 * 목업에서는 이 브라우저의 localStorage 한 곳에 저장된다.
 * (같은 브라우저의 다른 계정에게도 보이므로 '팀 공유'처럼 동작)
 */
import { accountKey } from './auth.js';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const STORE_KEY = 'docs';
// 로컬 날짜(YYYY-MM-DD). toISOString은 UTC라 한국 시간 오전 9시 전에는 전날로 찍힘
const today = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function read() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function write(docs) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(docs));
  } catch {
    throw new Error('저장 공간이 부족하거나 브라우저 저장이 차단되어 저장하지 못했어요.');
  }
}

// 편집 가능한 필드만 골라냄
const pickFields = ({ title, state, tags, related, content }) => ({
  title: title.trim(),
  state,
  tags,
  related,
  content: content.trim(),
});

// tags를 모두 가진 글만 반환 (AND). 비어 있으면 전체
export async function listDocs(tags = []) {
  await delay();
  return read().filter((d) => tags.every((t) => d.tags?.includes(t)));
}

// 글에 쓰인 전체 태그 (사전순)
export async function listTags() {
  await delay(150);
  return [...new Set(read().flatMap((d) => d.tags ?? []))].sort();
}

export async function getDoc(id) {
  await delay(150);
  return read().find((d) => d.id === id) ?? null;
}

export async function createDoc(user, fields) {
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
  write([doc, ...read()]);
  return doc;
}

export async function updateDoc(user, id, fields) {
  await delay();
  const docs = read();
  const idx = docs.findIndex((d) => d.id === id);
  if (idx < 0) throw new Error('글을 찾을 수 없어요.');
  if (docs[idx].authorKey !== accountKey(user)) throw new Error('작성자만 수정할 수 있어요.');
  docs[idx] = { ...docs[idx], ...pickFields(fields), updatedAt: today() };
  write(docs);
  return docs[idx];
}

export async function deleteDoc(user, id) {
  await delay();
  const docs = read();
  const doc = docs.find((d) => d.id === id);
  if (!doc) return;
  if (doc.authorKey !== accountKey(user)) throw new Error('작성자만 삭제할 수 있어요.');
  write(docs.filter((d) => d.id !== id));
}
