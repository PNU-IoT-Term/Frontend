// 관리자 로그 화면용 시간 표시 (브라우저 로컬 시간 기준)
const pad = (n, w = 2) => String(n).padStart(w, '0');
const DAY = 24 * 60 * 60_000;

export function formatTs(ts) {
  const d = new Date(ts);
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

export function formatClock(ts) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// 차트 x축: 간격이 몇 시간 이상이면 날짜까지
export function formatTick(ts, step) {
  const d = new Date(ts);
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return step >= 3 * 60 * 60_000 ? `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}시` : hm;
}

export function formatRange(from, to) {
  const a = new Date(from);
  const b = new Date(to);
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  return to - from >= DAY || a.getDate() !== b.getDate()
    ? `${md(a)} ${hm(a)} – ${md(b)} ${hm(b)}`
    : `${md(a)} ${hm(a)} – ${hm(b)}`;
}
