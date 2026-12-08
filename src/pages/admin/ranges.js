// 관리자 로그·지표 화면이 같이 쓰는 시간 범위와 URL 필터 도우미
export const MIN = 60_000;

export const RANGES = [
  { id: '15m', label: '15분', ms: 15 * MIN },
  { id: '1h', label: '1시간', ms: 60 * MIN },
  { id: '6h', label: '6시간', ms: 6 * 60 * MIN },
  { id: '24h', label: '24시간', ms: 24 * 60 * MIN },
  { id: '7d', label: '7일', ms: 7 * 24 * 60 * MIN },
];

export const AUTO_REFRESH_MS = 30_000;

export const splitList = (v) => (v ? v.split(',').filter(Boolean) : []);

// 칩 토글: 비어 있으면 '전체'. 전부 고르거나 전부 끄면 다시 '전체'
export function toggleIn(list, value, all) {
  const active = list.length ? list : all;
  const next = active.includes(value) ? active.filter((x) => x !== value) : [...active, value];
  return next.length === 0 || next.length === all.length ? [] : next;
}

// 현재 범위를 실제 시각 구간으로
export function resolveWindow(range, customFrom, customTo, now = Date.now()) {
  if (range === 'custom' && customFrom && customTo > customFrom) return { from: customFrom, to: customTo };
  const r = RANGES.find((x) => x.id === range) ?? RANGES[1];
  return { from: now - r.ms, to: now };
}

// 로그 탭으로 넘어가는 주소 (지표 화면에서 구간·서비스를 그대로 넘김)
export function logsUrl({ from, to, services = [], levels = [] }) {
  const sp = new URLSearchParams({ range: 'custom', from: String(Math.floor(from)), to: String(Math.ceil(to)) });
  if (services.length) sp.set('services', services.join(','));
  if (levels.length) sp.set('levels', levels.join(','));
  return `/admin/logs?${sp}`;
}
