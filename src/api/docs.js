/**
 * 해결 기록 API. 기록은 레포에 속하지 않고 단체 전체가 함께 본다.
 * 같은 호스트의 /api 경로가 백엔드로 라우팅된다 (로컬 개발은 vite proxy).
 * /documents는 로그인(auth_token 쿠키)이 필요하고, 없거나 만료되면 401 (err.status로 구분).
 *   GET    /api/v1/documents?tags=a,b → listDocs(tags)  (모든 태그를 가진 글만, AND)
 *   GET    /api/v1/documents/:id   → getDoc
 *   POST   /api/v1/documents       → createDoc
 *   PUT    /api/v1/documents/:id   → updateDoc
 *   DELETE /api/v1/documents/:id   → deleteDoc
 *   GET    /api/v1/tags            → listTags
 */

// 실패 시 백엔드의 {"error": "..."} 메시지로 throw. 204는 body가 없음
async function request(path, options) {
  const res = await fetch(`/api/v1${path}`, options);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const err = new Error(
      res.status === 401
        ? '로그인이 만료됐어요. 다시 로그인해 주세요.'
        : body?.error ?? `요청에 실패했어요. (${res.status})`,
    );
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

// 백엔드가 모르는 필드를 거절(400)하므로 title, content, tags만 보냄
const jsonBody = (method, { title, content, tags }) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: title.trim(), content: content.trim(), tags }),
});

// tags를 모두 가진 글만 반환 (AND). 비어 있으면 전체. 목록에는 content가 없음
export async function listDocs(tags = []) {
  const query = tags.length ? `?tags=${encodeURIComponent(tags.join(','))}` : '';
  return request(`/documents${query}`);
}

// 글에 쓰인 전체 태그 (사전순)
export async function listTags() {
  return request('/tags');
}

// 없는 글이면 null
export async function getDoc(id) {
  try {
    return await request(`/documents/${id}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function createDoc(fields) {
  return request('/documents', jsonBody('POST', fields));
}

export async function updateDoc(id, fields) {
  return request(`/documents/${id}`, jsonBody('PUT', fields));
}

export async function deleteDoc(id) {
  await request(`/documents/${id}`, { method: 'DELETE' });
}
