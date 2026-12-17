/**
 * 관리자 지표 API.
 * 로깅 백엔드가 Prometheus(오픈시프트에서는 Thanos Querier)에 PromQL로 질의하고 정리한 결과를 받는다.
 * 브라우저는 PromQL을 직접 보내지 않고, 구간과 서비스만 넘긴다.
 *
 *   GET /api/metrics/v1/query?from&to&services&step   → getMetrics
 *   GET /api/metrics/v1/events?from&to&services       → listMetricEvents
 *   GET /api/metrics/v1/pods?services                 → listPods
 *
 * 백엔드에서 쓸 PromQL 예시 (namespace="devledger", 서비스는 파드의 app 라벨):
 *   요청 수(분당)  sum by (app) (rate(http_server_requests_seconds_count[5m])) * 60
 *   에러율(%)     sum by (app) (rate(http_server_requests_seconds_count{status=~"5.."}[5m]))
 *                / sum by (app) (rate(http_server_requests_seconds_count[5m])) * 100
 *   응답 p95(ms)  histogram_quantile(0.95, sum by (app, le) (rate(http_server_requests_seconds_bucket[5m]))) * 1000
 *   CPU(m)        sum by (app) (rate(container_cpu_usage_seconds_total{container!=""}[5m])) * 1000
 *   메모리(MiB)   sum by (app) (container_memory_working_set_bytes{container!=""}) / 2^20
 *   재시작        increase(kube_pod_container_status_restarts_total[5m])
 *
 * VITE_USE_MOCK_METRICS=false 로 실행하면 실제 백엔드를 호출하고, 그 외에는 목업 데이터를 쓴다.
 */
import { getMockMetrics, mockPods, p95 } from '../data/mockMetrics.js';
import { SERVICES } from '../data/mockLogs.js';
import { stepFor } from './logs.js';

const USE_MOCK = import.meta.env.VITE_USE_MOCK_METRICS !== 'false';
const MINUTE = 60_000;
const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));

export const METRIC_KEYS = ['requests', 'errorRate', 'latencyP95', 'cpu', 'memory'];

async function request(path, params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    qs.set(k, Array.isArray(v) ? v.join(',') : String(v));
  }
  const query = qs.toString();
  const res = await fetch(`/api/metrics/v1${path}${query ? `?${query}` : ''}`);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    // 백엔드 메시지는 한국어. 403은 화면이 관리자인데 토큰의 role이 예전 값일 때라 다시 로그인하면 풀림
    const message =
      res.status === 403 ? '관리자 권한을 확인하지 못했어요. 로그아웃한 뒤 다시 로그인해 주세요.' : body?.error;
    const err = new Error(message ?? `지표를 불러오지 못했어요. (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

// ── 목업 집계 ────────────────────────────────────────────────
// [from, to) 구간의 분 단위 인덱스 범위 (데이터가 있는 곳만)
function minuteRange(m, from, to) {
  const a = Math.max(0, Math.ceil((from - m.start) / MINUTE));
  const b = Math.min(m.n, Math.ceil((to - m.start) / MINUTE));
  return [a, b];
}

function summarize(m, services, from, to) {
  const [a, b] = minuteRange(m, from, to);
  if (b <= a) return null;
  let req = 0;
  let err = 0;
  const lat = [];
  for (const s of services) {
    const d = m.per[s];
    for (let i = a; i < b; i++) {
      req += d.req[i];
      err += d.err[i];
      if (d.lat[i].length) lat.push(...d.lat[i]);
    }
  }
  const restarts = m.restarts.filter((x) => x.ts >= from && x.ts < to && services.includes(x.service)).length;
  return {
    requestsPerMin: req / (b - a),
    errorRate: req ? (err / req) * 100 : 0,
    latencyP95: p95(lat),
    restarts,
  };
}

function mockSeries(m, services, from, to, step) {
  const first = Math.floor(from / step) * step;
  const count = Math.ceil((to - first) / step);
  const series = Object.fromEntries(METRIC_KEYS.map((k) => [k, []]));
  for (let j = 0; j < count; j++) {
    const start = first + j * step;
    const [a, b] = minuteRange(m, Math.max(start, from), Math.min(start + step, to));
    const point = Object.fromEntries(METRIC_KEYS.map((k) => [k, { start, values: {} }]));
    for (const s of services) {
      const d = m.per[s];
      if (b <= a) {
        for (const k of METRIC_KEYS) point[k].values[s] = null;
        continue;
      }
      let req = 0;
      let err = 0;
      let cpu = 0;
      let mem = 0;
      const lat = [];
      for (let i = a; i < b; i++) {
        req += d.req[i];
        err += d.err[i];
        cpu += d.cpu[i];
        mem += d.mem[i];
        if (d.lat[i].length) lat.push(...d.lat[i]);
      }
      const mins = b - a;
      point.requests.values[s] = req / mins;
      point.errorRate.values[s] = req ? (err / req) * 100 : 0;
      point.latencyP95.values[s] = p95(lat);
      point.cpu.values[s] = cpu / mins;
      point.memory.values[s] = mem / mins;
    }
    for (const k of METRIC_KEYS) series[k].push(point[k]);
  }
  return series;
}

// 분 단위 값이 기준을 넘는 연속 구간 찾기
function runs(a, b, test, minLen) {
  const out = [];
  let begin = null;
  for (let i = a; i <= b; i++) {
    const on = i < b && test(i);
    if (on && begin === null) begin = i;
    if (!on && begin !== null) {
      if (i - begin >= minLen) out.push([begin, i]);
      begin = null;
    }
  }
  return out;
}

function mockEvents(m, services, from, to) {
  const [a, b] = minuteRange(m, from, to);
  const at = (i) => m.start + i * MINUTE;
  const events = [];
  for (const s of services) {
    const d = m.per[s];
    // 최근 5분 이동 합으로 판단 (Prometheus 알림 규칙의 rate(...[5m])와 비슷하게)
    const window = (arr, i) => {
      let sum = 0;
      for (let k = Math.max(0, i - 4); k <= i; k++) sum += arr[k];
      return sum;
    };
    for (const [i0, i1] of runs(a, b, (i) => {
      const req = window(d.req, i);
      return req >= 5 && window(d.err, i) / req > 0.05;
    }, 3)) {
      let peak = 0;
      for (let i = i0; i < i1; i++) {
        const req = window(d.req, i);
        if (req) peak = Math.max(peak, (window(d.err, i) / req) * 100);
      }
      events.push({
        id: `err-${s}-${i0}`,
        severity: 'critical',
        kind: 'error_rate',
        service: s,
        title: '에러율 급증',
        detail: `5xx 비율 최고 ${peak.toFixed(0)}% (기준 5%)`,
        start: at(i0),
        end: at(i1),
      });
    }
    if (s === 'data-api') {
      for (const [i0, i1] of runs(a, b, (i) => {
        const lat = [];
        for (let k = Math.max(0, i - 4); k <= i; k++) lat.push(...d.lat[k]);
        return (p95(lat) ?? 0) > 1000;
      }, 3)) {
        events.push({
          id: `lat-${s}-${i0}`,
          severity: 'warning',
          kind: 'latency',
          service: s,
          title: '응답 지연',
          detail: '응답 시간 p95가 1초를 넘음',
          start: at(i0),
          end: at(i1),
        });
      }
    }
  }
  for (const x of m.restarts) {
    if (x.ts < from || x.ts >= to || !services.includes(x.service)) continue;
    events.push({
      id: `restart-${x.pod}-${x.ts}`,
      severity: 'warning',
      kind: 'restart',
      service: x.service,
      title: '파드 재시작',
      detail: `${x.pod} · liveness probe 실패`,
      start: x.ts,
      end: x.ts + MINUTE,
    });
  }
  return events.sort((x, y) => y.start - x.start);
}

const pickServices = (services) => (services?.length ? services : SERVICES);

// ── 공개 API ─────────────────────────────────────────────────
/**
 * 서비스별 시계열과 요약.
 * 반환: { step, series: { requests|errorRate|latencyP95|cpu|memory: [{ start, values: { [service]: number|null } }] },
 *         summary: { requestsPerMin, errorRate, latencyP95, restarts }, previous: 같은 길이 직전 구간 요약 | null }
 */
export async function getMetrics({ from, to, services }) {
  const step = stepFor(to - from);
  if (!USE_MOCK) return request('/query', { from, to, services, step });
  await delay();
  const m = getMockMetrics();
  const list = pickServices(services);
  const len = to - from;
  return {
    step,
    series: mockSeries(m, list, from, to, step),
    summary: summarize(m, list, from, to),
    previous: from - len >= m.start ? summarize(m, list, from - len, from) : null,
  };
}

/** 알림 규칙에 걸린 구간 (에러율 급증, 응답 지연, 파드 재시작), 최신순 */
export async function listMetricEvents({ from, to, services }) {
  if (!USE_MOCK) return request('/events', { from, to, services });
  await delay(150);
  return mockEvents(getMockMetrics(), pickServices(services), from, to);
}

/** 파드 현재 상태 */
export async function listPods({ services } = {}) {
  if (!USE_MOCK) return request('/pods', { services });
  await delay(150);
  const list = pickServices(services);
  return mockPods().filter((p) => list.includes(p.service));
}
