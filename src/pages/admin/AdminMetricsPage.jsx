import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { listServices } from '../../api/logs.js';
import { getMetrics, listMetricEvents, listPods } from '../../api/metrics.js';
import MetricChart from './MetricChart.jsx';
import { formatClock, formatRange } from './format.js';
import { RANGES, AUTO_REFRESH_MS, MIN, splitList, toggleIn, resolveWindow, logsUrl } from './ranges.js';

// ── 표시 형식 ────────────────────────────────────────────────
const fmtCount = (v) => (v >= 100 ? Math.round(v).toLocaleString() : v >= 10 ? v.toFixed(0) : v.toFixed(1));
const fmtPct = (v) => `${v >= 10 || Number.isInteger(v) ? Math.round(v) : v.toFixed(1)}%`;
const fmtMs = (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}s` : `${Math.round(v)}ms`);
const fmtCpu = (v) => `${Math.round(v)}m`;
const orDash = (v, format) => (v == null ? '–' : format(v)); // 막 뜬 파드는 아직 값이 없을 수 있음
const fmtMem = (v, axis) => (axis ? `${Math.round(v)}` : `${Math.round(v)} MiB`);

const CHARTS = [
  { key: 'requests', title: '분당 요청 수', unit: '회/분', format: fmtCount, minMax: 4 },
  { key: 'errorRate', title: '에러율', unit: '5xx 비율', format: fmtPct, minMax: 5, levels: ['error'] },
  { key: 'latencyP95', title: '응답 시간 p95', unit: '95%가 이 안에 응답', format: fmtMs, minMax: 100 },
  { key: 'cpu', title: 'CPU 사용량', unit: '밀리코어, 파드 합계', format: fmtCpu, minMax: 50 },
  { key: 'memory', title: '메모리 사용량', unit: 'MiB, 파드 합계', format: fmtMem, minMax: 64 },
];

function formatAge(ms) {
  const m = Math.floor(ms / MIN);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d) return `${d}일 ${h}시간`;
  if (h) return `${h}시간 ${m % 60}분`;
  return `${m}분`;
}

// 직전 같은 길이 구간과 비교한 변화
function delta(cur, prev, kind) {
  if (cur == null || prev == null) return null;
  if (kind === 'pp') {
    const diff = cur - prev;
    if (Math.abs(diff) < 0.05) return '변화 없음';
    return `${diff > 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(1)}%p`;
  }
  if (!prev) return null;
  const pct = ((cur - prev) / prev) * 100;
  if (Math.abs(pct) < 0.5) return '변화 없음';
  return `${pct > 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(0)}%`;
}

const SEVERITY = {
  critical: { label: '심각', icon: '!' },
  warning: { label: '주의', icon: '△' },
};

/**
 * 관리자 지표 조회 (Prometheus).
 * URL 쿼리: range=15m|1h|6h|24h|7d|custom (custom이면 from, to), services=a,b
 * 그래프나 이벤트를 누르면 같은 구간의 로그 탭으로 이동.
 */
export default function AdminMetricsPage() {
  const navigate = useNavigate();
  const { logoutIfExpired } = useAuth();
  const [sp, setSp] = useSearchParams();
  const range = sp.get('range') ?? '1h';
  const customFrom = Number(sp.get('from')) || 0;
  const customTo = Number(sp.get('to')) || 0;
  const services = useMemo(() => splitList(sp.get('services')), [sp]);
  const isCustom = range === 'custom' && customFrom && customTo > customFrom;

  const update = useCallback(
    (patch) => {
      const next = new URLSearchParams(sp);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) next.delete(k);
        else next.set(k, Array.isArray(v) ? v.join(',') : String(v));
      }
      setSp(next, { replace: true });
    },
    [sp, setSp],
  );

  const [allServices, setAllServices] = useState([]);
  const [auto, setAuto] = useState(false);
  const [tick, setTick] = useState(0);
  const [data, setData] = useState(null); // { win, metrics, events, pods }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    listServices().then(setAllServices).catch(() => setAllServices([]));
  }, []);

  useEffect(() => {
    if (!auto || isCustom) return;
    const t = setInterval(() => setTick((n) => n + 1), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [auto, isCustom]);

  useEffect(() => {
    let alive = true;
    const win = resolveWindow(range, customFrom, customTo);
    const query = { ...win, services };
    setLoading(true);
    setError('');
    Promise.all([getMetrics(query), listMetricEvents(query), listPods({ services })])
      .then(([metrics, events, pods]) => {
        if (!alive) return;
        setData({ win, metrics, events, pods });
        setUpdatedAt(Date.now());
      })
      .catch((err) => {
        if (!alive) return;
        setError(err.message || '지표를 불러오지 못했어요.');
        if (err.status === 403) setData(null);
        logoutIfExpired(err);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [range, isCustom, customFrom, customTo, services, tick, logoutIfExpired]);

  // 색은 전체 서비스 목록에서의 순서로 고정 (필터로 일부를 꺼도 그대로)
  const colorOf = useCallback((s) => allServices.indexOf(s) + 1 || 1, [allServices]);
  const shown = services.length ? allServices.filter((s) => services.includes(s)) : allServices;
  const rangeLabel = isCustom ? '같은 길이 구간' : RANGES.find((r) => r.id === range)?.label ?? '1시간';

  const toLogs = (from, to, levels = [], svc = services) =>
    navigate(logsUrl({ from, to, services: svc, levels }));

  const sum = data?.metrics.summary;
  const prev = data?.metrics.previous;
  const tiles = sum && [
    {
      label: '분당 요청 수',
      value: fmtCount(sum.requestsPerMin),
      sub: delta(sum.requestsPerMin, prev?.requestsPerMin),
    },
    {
      label: '에러율 (5xx)',
      value: fmtPct(sum.errorRate),
      sub: delta(sum.errorRate, prev?.errorRate, 'pp'),
      tone: sum.errorRate >= 1 ? 'error' : null,
    },
    {
      label: '응답 시간 p95',
      value: sum.latencyP95 == null ? '–' : fmtMs(sum.latencyP95),
      sub: delta(sum.latencyP95, prev?.latencyP95),
      tone: sum.latencyP95 >= 1000 ? 'warn' : null,
    },
    {
      label: '파드 재시작',
      value: `${sum.restarts}회`,
      sub: `실행 중 ${data.pods.filter((p) => p.ready).length}/${data.pods.length}`,
      tone: sum.restarts ? 'warn' : null,
    },
  ];

  return (
    <div className="logs metrics">
      <header className="logs__head">
        <div>
          <h1>지표</h1>
        </div>
        <div className="logs__refresh">
          {updatedAt && <span className="logs__updated">{formatClock(updatedAt)} 기준</span>}
          <label className="switch">
            <input
              type="checkbox"
              checked={auto && !isCustom}
              disabled={isCustom}
              onChange={(e) => setAuto(e.target.checked)}
            />
            <span>30초마다 새로고침</span>
          </label>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => setTick((n) => n + 1)}
            disabled={loading}
          >
            새로고침
          </button>
        </div>
      </header>

      <section className="logs__filters" aria-label="지표 필터">
        <div className="logs__filter-row">
          <div className="segmented" role="radiogroup" aria-label="시간 범위">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={!isCustom && range === r.id}
                className="segmented__item"
                onClick={() => update({ range: r.id, from: null, to: null })}
              >
                {r.label}
              </button>
            ))}
          </div>
          {isCustom && (
            <span className="filter-pill">
              {formatRange(customFrom, customTo)}
              <button
                type="button"
                aria-label="선택한 구간 해제"
                onClick={() => update({ range: '1h', from: null, to: null })}
              >
                ×
              </button>
            </span>
          )}

          <span className="logs__filter-label logs__filter-label--gap">서비스</span>
          {allServices.map((s) => {
            const on = !services.length || services.includes(s);
            return (
              <button
                key={s}
                type="button"
                className={`level-chip${on ? ' is-active' : ''}`}
                aria-pressed={on}
                onClick={() => update({ services: toggleIn(services, s, allServices) })}
              >
                <i className={`dot series--${colorOf(s)}`} /> {s}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <p className="login__alert" role="alert">
          {error}
        </p>
      )}

      {!data ? (
        !error && <p className="ws-muted">지표를 불러오는 중…</p>
      ) : (
        <div className={loading ? 'logs__content is-loading' : 'logs__content'}>
          <div className="logs__tiles">
            {tiles?.map((t) => (
              <div key={t.label} className={`logs__tile${t.tone ? ` logs__tile--${t.tone}` : ''}`}>
                <span>{t.label}</span>
                <strong>{t.value}</strong>
                {t.sub && (
                  <small className="metrics__delta">
                    {t.label === '파드 재시작' ? t.sub : `직전 ${rangeLabel} 대비 ${t.sub}`}
                  </small>
                )}
              </div>
            ))}
          </div>

          <div className="metrics__grid">
            {CHARTS.map((c) => {
              const points = data.metrics.series[c.key];
              return (
                <section key={c.key} className="logs__card">
                  <div className="logs__card-head">
                    <h2>
                      {c.title} <span className="metrics__unit">{c.unit}</span>
                    </h2>
                    <div className="logs__legend">
                      {shown.map((s) => (
                        <span key={s}>
                          <i className={`dot series--${colorOf(s)}`} /> {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <MetricChart
                    points={points}
                    step={data.metrics.step}
                    services={shown}
                    colorOf={colorOf}
                    format={c.format}
                    minMax={c.minMax}
                    label={`${c.title} 서비스별 추이, 구간 ${points.length}개`}
                    onSelect={(start) => toLogs(start, start + data.metrics.step, c.levels)}
                  />
                </section>
              );
            })}

            <section className="logs__card">
              <div className="logs__card-head">
                <h2>
                  감지된 이상 <span className="metrics__unit">알림 규칙 기준</span>
                </h2>
              </div>
              {data.events.length === 0 ? (
                <p className="ws-muted logs__none">이 기간에 감지된 이상이 없어요.</p>
              ) : (
                <ol className="metric-events">
                  {data.events.slice(0, 6).map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() =>
                          toLogs(
                            ev.start - 5 * MIN,
                            ev.end + 5 * MIN,
                            ev.kind === 'error_rate' ? ['error'] : [],
                            [ev.service],
                          )
                        }
                      >
                        <span className={`severity severity--${ev.severity}`}>
                          <span aria-hidden="true">{SEVERITY[ev.severity].icon}</span>
                          {SEVERITY[ev.severity].label}
                        </span>
                        <span className="metric-events__body">
                          <strong>
                            {ev.title} <span className="metric-events__svc">{ev.service}</span>
                          </strong>
                          <span className="metric-events__meta">
                            {formatRange(ev.start, ev.end)} · {ev.detail}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
              {data.events.length > 6 && <p className="ws-muted metrics__more">외 {data.events.length - 6}건</p>}
            </section>
          </div>

          <section className="logs__card metrics__pods">
            <div className="logs__card-head">
              <h2>
                파드 <span className="metrics__unit">현재 상태</span>
              </h2>
              <Link to={logsUrl({ ...data.win, services })} className="metrics__link">
                이 기간 로그 보기 →
              </Link>
            </div>
            <div className="metrics__table-wrap">
              <table className="metrics__table">
                <thead>
                  <tr>
                    <th>파드</th>
                    <th>서비스</th>
                    <th>상태</th>
                    <th className="num">재시작</th>
                    <th className="num">CPU</th>
                    <th className="num">메모리</th>
                    <th className="num">실행 시간</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pods.map((p) => (
                    <tr key={p.name}>
                      <td className="mono">{p.name}</td>
                      <td>
                        <span className="metrics__svc">
                          <i className={`dot series--${colorOf(p.service)}`} /> {p.service}
                        </span>
                      </td>
                      <td>
                        <span className={`pod-status${p.ready ? ' is-ready' : ''}`}>
                          <span aria-hidden="true">{p.ready ? '●' : '○'}</span> {p.phase}
                        </span>
                      </td>
                      <td className="num">
                        <span className={p.restarts ? 'metrics__warn' : ''}>{p.restarts}</span>
                        {p.lastRestartTs && (
                          <span className="metrics__sub"> · {formatClock(p.lastRestartTs)}</span>
                        )}
                      </td>
                      <td className="num">{orDash(p.cpuMillicores, fmtCpu)}</td>
                      <td className="num">{orDash(p.memoryMiB, (v) => fmtMem(v))}</td>
                      <td className="num">{orDash(p.startedAt, (v) => formatAge(Date.now() - v))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
