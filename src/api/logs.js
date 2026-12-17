/**
 * 관리자 로그 API.
 * 로깅 백엔드(별도 서비스)가 LokiStack에 LogQL로 질의하고 정제한 결과를 받는다.
 * 브라우저는 LogQL을 직접 보내지 않고, 정해진 조건만 넘긴다.
 *
 *   GET /api/logs/v1/services                        → listServices
 *   GET /api/logs/v1/entries?from&to&services&levels&q&request_id&limit&cursor → listLogs
 *   GET /api/logs/v1/stats?from&to&services&levels&q&request_id   → getLogStats
 *
 * 시간(from, to)은 밀리초 epoch. 로그 항목 형태:
 *   { id, ts, level: 'error'|'warn'|'info'|'debug', service, namespace, pod, message, fields: {...}, raw }
 *
 * VITE_USE_MOCK_LOGS=false 로 실행하면 실제 백엔드를 호출하고, 그 외에는 목업 데이터를 쓴다.
 */
import { getMockLogs, SERVICES } from '../data/mockLogs.js';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_LOGS !== 'false';
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

export const LEVELS = ['error', 'warn', 'info', 'debug'];

// 범위에 맞춰 막대 수가 30~60개 정도 되는 간격
export function stepFor(rangeMs) {
  const min = 60_000;
  if (rangeMs <= 60 * min) return min;
  if (rangeMs <= 6 * 60 * min) return 10 * min;
  if (rangeMs <= 24 * 60 * min) return 30 * min;
  return 3 * 60 * min;
}

// ── 실제 백엔드 호출 ─────────────────────────────────────────
async function request(path, params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    qs.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const query = qs.toString();
  const res = await fetch(`/api/logs/v1${path}${query ? `?${query}` : ''}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    // 백엔드 메시지는 한국어. 403은 화면이 관리자인데 토큰의 role이 예전 값일 때라 다시 로그인하면 풀림
    const message =
      res.status === 403 ? '관리자 권한을 확인하지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.' : body?.error;
    const err = new Error(message ?? `로그를 불러오지 못했어요. (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// ── 목업 필터 ────────────────────────────────────────────────
function filterMock({ from, to, services = [], levels = [], q = '', requestId = '' }) {
  const query = q.trim().toLowerCase();
  const rid = requestId.trim();
  return getMockLogs().filter(
    (e) =>
      e.ts >= from &&
      e.ts < to &&
      (services.length === 0 || services.includes(e.service)) &&
      (levels.length === 0 || levels.includes(e.level)) &&
      (!rid || e.fields.request_id === rid) &&
      (!query ||
        e.message.toLowerCase().includes(query) ||
        e.raw.toLowerCase().includes(query)),
  );
}

// ── 공개 API ─────────────────────────────────────────────────
export async function listServices() {
  if (!USE_MOCK) return request('/services', {});
  await delay(100);
  return SERVICES;
}

/** 최신순 로그. cursor를 넘기면 그 다음 페이지 */
export async function listLogs({ limit = 100, cursor, ...filters }) {
  if (!USE_MOCK) {
    return request('/entries', {
      from: filters.from,
      to: filters.to,
      services: filters.services,
      levels: filters.levels,
      q: filters.q,
      request_id: filters.requestId,
      limit,
      cursor,
    });
  }
  await delay();
  const all = filterMock(filters);
  const offset = cursor ? Number(cursor) : 0;
  const entries = all.slice(offset, offset + limit);
  const next = offset + limit < all.length ? String(offset + limit) : null;
  return { entries, nextCursor: next, total: all.length };
}

/** 시간대별 레벨 개수, 합계, 많이 난 에러 */
export async function getLogStats(filters) {
  const step = stepFor(filters.to - filters.from);
  if (!USE_MOCK) {
    return request('/stats', {
      from: filters.from,
      to: filters.to,
      services: filters.services,
      levels: filters.levels,
      q: filters.q,
      request_id: filters.requestId,
      step,
    });
  }
  await delay();
  const entries = filterMock(filters);
  const first = Math.floor(filters.from / step) * step;
  const count = Math.ceil((filters.to - first) / step);
  const buckets = Array.from({ length: count }, (_, i) => ({
    start: first + i * step,
    error: 0,
    warn: 0,
    info: 0,
    debug: 0,
  }));
  const totals = { total: entries.length, error: 0, warn: 0, info: 0, debug: 0 };
  const errors = new Map();
  for (const e of entries) {
    const b = buckets[Math.floor((e.ts - first) / step)];
    if (b) b[e.level]++;
    totals[e.level]++;
    if (e.level === 'error') {
      const key = `${e.service}\u0000${e.message}`;
      const cur = errors.get(key) ?? { service: e.service, message: e.message, count: 0, lastTs: 0 };
      cur.count++;
      cur.lastTs = Math.max(cur.lastTs, e.ts);
      errors.set(key, cur);
    }
  }
  const topErrors = [...errors.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  return { step, buckets, totals, topErrors };
}
