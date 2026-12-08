// 목업 지표 데이터: 로깅 백엔드가 Prometheus(Thanos Querier)에서 가져와 정리한 결과라고 가정
// - 요청 수·에러·응답 시간은 목업 로그(mockLogs.js)에서 그대로 세서 로그 탭과 숫자가 맞음
// - CPU·메모리·재시작은 같은 장애 구간에 맞춰 만들어 냄
// 실제 연동 시 이 파일은 쓰지 않음 (src/api/metrics.js 참고)
import { getMockLogs, getMockTimeline, traffic, SERVICES, PODS } from './mockLogs.js';

const MINUTE = 60_000;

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

// 서비스별 분 단위 원자료
function build() {
  const r = rng(77);
  const { start, end, dbOutage, slowdown } = getMockTimeline();
  const n = Math.round((end - start) / MINUTE);
  const per = Object.fromEntries(
    SERVICES.map((s) => [
      s,
      {
        req: new Uint32Array(n),
        err: new Uint32Array(n),
        lat: Array.from({ length: n }, () => []),
        cpu: new Float32Array(n),
        mem: new Float32Array(n),
      },
    ]),
  );

  // 로그에서 요청·에러·응답 시간 세기
  for (const e of getMockLogs()) {
    const i = Math.floor((e.ts - start) / MINUTE);
    const m = per[e.service];
    if (!m || i < 0 || i >= n) continue;
    const f = e.fields;
    if (e.service === 'log-api') {
      if (f.duration_ms === undefined) continue;
      m.req[i]++;
      m.lat[i].push(f.duration_ms);
      continue;
    }
    if (f.status === undefined) continue;
    m.req[i]++;
    if (f.status >= 500) m.err[i]++;
    // nginx 접근 로그에는 응답 시간이 없어서 정적 파일 수준으로 채움
    const latency = e.service === 'frontend' ? 2 + Math.round(r() * 12) : f.latency_ms;
    if (latency !== undefined) m.lat[i].push(latency);
  }

  // 재시작: DB 장애 중 data-api 파드 하나가 liveness 실패로 두 번 재시작
  const restartPod = PODS['data-api'][0];
  const restarts = [dbOutage[0] + 9 * MINUTE, dbOutage[0] + 18 * MINUTE].map((ts) => ({ pod: restartPod, service: 'data-api', ts }));
  const lastRestart = restarts[restarts.length - 1].ts;

  const inRange = (t, [a, b]) => t >= a && t < b;
  for (let i = 0; i < n; i++) {
    const ts = start + i * MINUTE;
    const load = traffic(ts);
    const slow = inRange(ts, slowdown);
    const outage = inRange(ts, dbOutage);
    const sinceRestart = ts >= lastRestart ? ts - lastRestart : ts - start + 3 * 24 * 60 * MINUTE;

    // CPU (밀리코어, 서비스 파드 합)
    const d = per['data-api'];
    d.cpu[i] = outage ? 25 + r() * 10 : 40 + d.req[i] * 18 + r() * 20 + (slow ? 650 + r() * 150 : 0);
    per.frontend.cpu[i] = 4 + per.frontend.req[i] * 1.5 + r() * 3;
    per['log-api'].cpu[i] = 12 + load * 10 + r() * 6 + (per['log-api'].req[i] ? 30 : 0);

    // 메모리 (MiB): GC 주기마다 오르내림. 재시작한 파드는 낮게 시작해서 천천히 오름
    const saw = (period, amp) => ((ts / MINUTE) % period) / period * amp;
    const warm = Math.min(1, sinceRestart / (6 * 60 * MINUTE));
    d.mem[i] = 190 + saw(30, 45) + (110 + 80 * warm) + saw(30, 40) + r() * 6;
    per.frontend.mem[i] = 22 + r() * 3;
    per['log-api'].mem[i] = 85 + saw(45, 30) + r() * 4;
  }

  return { start, end, n, per, restarts };
}

let cache = null;
export function getMockMetrics() {
  cache ??= build();
  return cache;
}

// 정렬된 배열에서 p95
export function p95(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}

/** 파드 목록 (현재 상태) */
export function mockPods() {
  const { end, per, restarts } = getMockMetrics();
  const last = Math.round((end - getMockMetrics().start) / MINUTE) - 1;
  return SERVICES.flatMap((service) =>
    PODS[service].map((name, idx, all) => {
      const podRestarts = restarts.filter((x) => x.pod === name);
      const lastRestartTs = podRestarts.length ? podRestarts[podRestarts.length - 1].ts : null;
      // 서비스 합계를 파드 수로 나누되, 재시작한 파드는 메모리가 덜 찬 상태
      const share = 1 / all.length;
      const memAdj = lastRestartTs ? 0.85 : all.length > 1 ? 1.15 : 1;
      return {
        name,
        service,
        phase: 'Running',
        ready: true,
        restarts: podRestarts.length,
        lastRestartTs,
        startedAt: lastRestartTs ?? end - (9 + idx) * 24 * 60 * MINUTE - idx * 37 * MINUTE,
        cpuMillicores: Math.round(per[service].cpu[last] * share),
        memoryMiB: Math.round(per[service].mem[last] * share * memAdj),
      };
    }),
  );
}
