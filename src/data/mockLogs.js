// 목업 로그 데이터: 로깅 백엔드가 LokiStack에서 가져와 정제한 결과라고 가정
// - 최근 7일, 분 단위로 생성 (시드 고정이라 새로고침해도 같은 흐름)
// - 서비스: data-api(Go JSON 로그), frontend(nginx 접근 로그), log-api(로깅 백엔드)
// - 장애 구간 2개를 넣어 차트·에러 목록이 비지 않도록 함
// 실제 연동 시 이 파일은 쓰지 않음 (src/api/logs.js 참고)

export const NAMESPACE = 'devledger';
export const SERVICES = ['data-api', 'frontend', 'log-api'];
const DAYS = 7;
const MINUTE = 60_000;

// 시드 고정 난수 (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PODS = {
  'data-api': ['data-api-7c9d8f6b5-x2k9q', 'data-api-7c9d8f6b5-m4tzp'],
  frontend: ['frontend-5f6c7d9b8-qwl2s'],
  'log-api': ['log-api-6b8f9c7d4-h7v3n'],
};

const DATA_PATHS = [
  ['GET', '/api/v1/documents'],
  ['GET', '/api/v1/documents/42'],
  ['GET', '/api/v1/tags'],
  ['POST', '/api/v1/documents'],
  ['PUT', '/api/v1/documents/17'],
  ['DELETE', '/api/v1/documents/9'],
];
const WEB_PATHS = ['/', '/mypage', '/mypage/docs', '/login', '/assets/index.js', '/favicon.svg'];
const AGENTS = ['Chrome/131', 'Safari/18', 'Firefox/133', 'Edge/131'];

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const hex = (r, n) =>
  Array.from({ length: n }, () => Math.floor(r() * 16).toString(16)).join('');

// 한국 시간 기준 하루 트래픽 곡선 (새벽 적고 오후 많음)
export function traffic(ts) {
  const h = (new Date(ts).getUTCHours() + 9) % 24;
  return 0.25 + 0.75 * Math.max(0, Math.sin(((h - 6) / 18) * Math.PI));
}

let mockNow = null;
/**
 * 목업 데이터의 기준 시각과 장애 구간. 지표 목업(mockMetrics.js)도 같은 값을 써서
 * 로그와 지표의 장애 시점이 맞도록 함
 */
export function getMockTimeline() {
  mockNow ??= Date.now();
  const end = Math.floor(mockNow / MINUTE) * MINUTE;
  return {
    start: end - DAYS * 24 * 60 * MINUTE,
    end,
    // 장애 1: 2시간 전부터 25분간 DB 연결 실패
    dbOutage: [end - 120 * MINUTE, end - 95 * MINUTE],
    // 장애 2: 어제 같은 시각부터 40분간 응답 지연
    slowdown: [end - 26 * 60 * MINUTE, end - 25 * 60 * MINUTE - 20 * MINUTE],
  };
}

function generate() {
  const r = rng(20261209);
  const { start, end, dbOutage, slowdown } = getMockTimeline();
  const inRange = (t, [a, b]) => t >= a && t < b;

  const out = [];
  let seq = 0;
  const push = (ts, level, service, message, fields, raw) => {
    out.push({
      id: `${ts}-${seq++}`,
      ts,
      level,
      service,
      namespace: NAMESPACE,
      pod: pick(r, PODS[service]),
      message,
      fields,
      raw,
    });
  };

  for (let m = start; m < end; m += MINUTE) {
    const load = traffic(m);
    const outage = inRange(m, dbOutage);
    const slow = inRange(m, slowdown);

    // data-api 요청 로그
    const reqs = Math.round(load * (2 + r() * 3));
    for (let i = 0; i < reqs; i++) {
      const ts = m + Math.floor(r() * MINUTE);
      const [method, path] = pick(r, DATA_PATHS);
      const requestId = hex(r, 12);
      let status = r() < 0.03 ? 404 : r() < 0.01 ? 400 : method === 'POST' ? 201 : 200;
      let latency = Math.round(8 + r() * 60);
      if (slow) latency = Math.round(900 + r() * 2400);
      if (outage && r() < 0.7) status = r() < 0.6 ? 500 : 503;

      if (status >= 500) {
        const error = 'dial tcp 10.128.2.31:5432: connect: connection refused';
        const fields = { request_id: requestId, method, path, status, latency_ms: latency, error };
        push(ts, 'error', 'data-api', 'failed to query documents', fields,
          JSON.stringify({ time: new Date(ts).toISOString(), level: 'ERROR', msg: 'failed to query documents', ...fields }));
        continue;
      }
      const level = latency > 1000 ? 'warn' : status >= 400 ? 'warn' : 'info';
      const msg = latency > 1000 ? 'slow request' : 'request completed';
      const fields = { request_id: requestId, method, path, status, latency_ms: latency };
      push(ts, level, 'data-api', msg, fields,
        JSON.stringify({ time: new Date(ts).toISOString(), level: level.toUpperCase(), msg, ...fields }));
    }

    // 장애 중 재시도 경고
    if (outage) {
      const ts = m + Math.floor(r() * MINUTE);
      const fields = { attempt: 1 + Math.floor(r() * 5), backoff_ms: 500 * (1 + Math.floor(r() * 4)) };
      push(ts, 'warn', 'data-api', 'retrying database connection', fields,
        JSON.stringify({ time: new Date(ts).toISOString(), level: 'WARN', msg: 'retrying database connection', ...fields }));
    }

    // 드물게 발생하는 기타 에러
    if (r() < 0.004) {
      const ts = m + Math.floor(r() * MINUTE);
      const fields = { request_id: hex(r, 12), method: 'PUT', path: '/api/v1/documents/17', status: 409 };
      push(ts, 'error', 'data-api', 'document version conflict', fields,
        JSON.stringify({ time: new Date(ts).toISOString(), level: 'ERROR', msg: 'document version conflict', ...fields }));
    }

    // frontend nginx 접근 로그
    const hits = Math.round(load * (3 + r() * 4));
    for (let i = 0; i < hits; i++) {
      const ts = m + Math.floor(r() * MINUTE);
      const path = pick(r, WEB_PATHS);
      const status = r() < 0.02 ? 404 : 200;
      const bytes = Math.round(300 + r() * 40000);
      const agent = pick(r, AGENTS);
      const ip = `10.131.${Math.floor(r() * 4)}.${Math.floor(r() * 250)}`;
      const level = status >= 400 ? 'warn' : 'info';
      push(ts, level, 'frontend', `GET ${path} ${status}`, { method: 'GET', path, status, bytes, client_ip: ip, user_agent: agent },
        `${ip} - - [${new Date(ts).toUTCString()}] "GET ${path} HTTP/1.1" ${status} ${bytes} "-" "${agent}"`);
    }

    // log-api: 5분마다 질의 기록, 가끔 느린 질의
    if (new Date(m).getUTCMinutes() % 5 === 0) {
      const ts = m + Math.floor(r() * MINUTE);
      const duration = Math.round(40 + r() * 200 + (r() < 0.015 ? 3000 : 0));
      const level = duration > 2000 ? 'warn' : r() < 0.2 ? 'debug' : 'info';
      const msg = duration > 2000 ? 'loki query slow' : 'loki query';
      const fields = { query: 'logs', range: '1h', duration_ms: duration };
      push(ts, level, 'log-api', msg, fields,
        JSON.stringify({ time: new Date(ts).toISOString(), level: level.toUpperCase(), msg, ...fields }));
    }
  }

  out.sort((a, b) => b.ts - a.ts);
  return out;
}

let cache = null;
// 처음 호출한 시각 기준으로 한 번만 생성
export function getMockLogs() {
  if (!cache) cache = generate();
  return cache;
}
