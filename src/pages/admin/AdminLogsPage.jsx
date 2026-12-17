import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { listServices, listLogs, getLogStats, LEVELS } from '../../api/logs.js';
import { SearchIcon, ChevronRightIcon } from '../../components/Icons.jsx';
import LogChart, { LEVEL_LABEL } from './LogChart.jsx';
import { formatTs, formatClock, formatRange } from './format.js';
import { RANGES, AUTO_REFRESH_MS, splitList, toggleIn, resolveWindow } from './ranges.js';

const PAGE_SIZE = 100;

/**
 * 관리자 로그 조회.
 * 필터는 URL 쿼리에 두어 새로고침·공유해도 같은 화면이 나오게 함.
 *   range=15m|1h|6h|24h|7d|custom (custom이면 from, to)
 *   services=a,b  levels=error,warn  q=검색어  rid=요청 ID
 */
export default function AdminLogsPage() {
  const { logoutIfExpired } = useAuth();
  const [sp, setSp] = useSearchParams();
  const range = sp.get('range') ?? '1h';
  const customFrom = Number(sp.get('from')) || 0;
  const customTo = Number(sp.get('to')) || 0;
  const services = useMemo(() => splitList(sp.get('services')), [sp]);
  const levels = useMemo(() => splitList(sp.get('levels')), [sp]);
  const q = sp.get('q') ?? '';
  const rid = sp.get('rid') ?? '';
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
  const [searchText, setSearchText] = useState(q);
  const [auto, setAuto] = useState(false);
  const [tick, setTick] = useState(0);
  const [data, setData] = useState(null); // { window, stats, entries, nextCursor, total }
  const [loading, setLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    listServices().then(setAllServices).catch(() => setAllServices([]));
  }, []);

  // URL의 검색어가 바뀌면(에러 목록 클릭 등) 입력칸도 맞춤
  useEffect(() => setSearchText(q), [q]);

  // 입력 후 잠깐 멈추면 검색 적용
  useEffect(() => {
    if (searchText === q) return;
    const t = setTimeout(() => update({ q: searchText.trim() }), 400);
    return () => clearTimeout(t);
  }, [searchText, q, update]);

  // 자동 새로고침 (고정 구간을 보고 있을 때는 의미 없어서 끔)
  useEffect(() => {
    if (!auto || isCustom) return;
    const t = setInterval(() => setTick((n) => n + 1), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [auto, isCustom]);

  useEffect(() => {
    let alive = true;
    const { from, to } = resolveWindow(range, customFrom, customTo);
    const filters = { from, to, services, levels, q, requestId: rid };
    setLoading(true);
    setError('');
    Promise.all([getLogStats(filters), listLogs({ ...filters, limit: PAGE_SIZE })])
      .then(([stats, page]) => {
        if (!alive) return;
        setData({ filters, stats, ...page });
        setUpdatedAt(Date.now());
      })
      .catch((err) => {
        if (!alive) return;
        setError(err.message || '로그를 불러오지 못했어요.');
        if (err.status === 403) setData(null);
        logoutIfExpired(err);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [range, isCustom, customFrom, customTo, services, levels, q, rid, tick, logoutIfExpired]);

  const loadMore = async () => {
    if (!data?.nextCursor) return;
    setMoreLoading(true);
    try {
      const page = await listLogs({ ...data.filters, limit: PAGE_SIZE, cursor: data.nextCursor });
      setData((d) => ({ ...d, entries: [...d.entries, ...page.entries], nextCursor: page.nextCursor }));
    } catch (err) {
      setError(err.message || '로그를 더 불러오지 못했어요.');
      logoutIfExpired(err);
    } finally {
      setMoreLoading(false);
    }
  };

  const stats = data?.stats;
  const errorRate = stats?.totals.total ? (stats.totals.error / stats.totals.total) * 100 : 0;
  const hasFilter = services.length || levels.length || q || rid || isCustom;

  return (
    <div className="logs">
      <header className="logs__head">
        <div>
          <h1>로그</h1>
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

      {/* ── 필터 ── */}
      <section className="logs__filters" aria-label="로그 필터">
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
          <label className="ws-search ws-search--sm logs__search">
            <SearchIcon width={16} height={16} />
            <input
              type="search"
              placeholder="메시지·원본 로그 검색 (예: connection refused)"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && update({ q: searchText.trim() })}
              aria-label="로그 검색"
            />
          </label>
        </div>

        <div className="logs__filter-row">
          <span className="logs__filter-label">서비스</span>
          {allServices.map((s) => {
            const on = !services.length || services.includes(s);
            return (
              <button
                key={s}
                type="button"
                className={`env-filter__chip${on ? ' is-active' : ''}`}
                aria-pressed={on}
                onClick={() => update({ services: toggleIn(services, s, allServices) })}
              >
                {s}
              </button>
            );
          })}

          <span className="logs__filter-label logs__filter-label--gap">레벨</span>
          {LEVELS.map((l) => {
            const on = !levels.length || levels.includes(l);
            return (
              <button
                key={l}
                type="button"
                className={`level-chip level-chip--${l}${on ? ' is-active' : ''}`}
                aria-pressed={on}
                onClick={() => update({ levels: toggleIn(levels, l, LEVELS) })}
              >
                <i className={`dot dot--${l}`} /> {LEVEL_LABEL[l]}
              </button>
            );
          })}

          {rid && (
            <span className="filter-pill">
              요청 ID <code>{rid}</code>
              <button type="button" aria-label="요청 ID 필터 해제" onClick={() => update({ rid: null })}>
                ×
              </button>
            </span>
          )}
          {hasFilter ? (
            <button
              type="button"
              className="logs__reset"
              onClick={() => setSp(new URLSearchParams({ range: isCustom ? '1h' : range }), { replace: true })}
            >
              필터 초기화
            </button>
          ) : null}
        </div>
      </section>

      {error && (
        <p className="login__alert" role="alert">
          {error}
        </p>
      )}

      {!data ? (
        !error && <p className="ws-muted">로그를 불러오는 중…</p>
      ) : (
        <div className={loading ? 'logs__content is-loading' : 'logs__content'}>
          {/* ── 요약 ── */}
          <div className="logs__tiles">
            <Tile label="전체 로그" value={stats.totals.total.toLocaleString()} />
            <Tile label="에러" value={stats.totals.error.toLocaleString()} tone="error" />
            <Tile label="경고" value={stats.totals.warn.toLocaleString()} tone="warn" />
            <Tile
              label="에러 비율"
              value={`${errorRate < 0.1 && errorRate > 0 ? '<0.1' : errorRate.toFixed(1)}%`}
              tone={errorRate >= 5 ? 'error' : undefined}
            />
          </div>

          {/* ── 차트 + 많이 난 에러 ── */}
          <div className="logs__grid">
            <section className="logs__card">
              <div className="logs__card-head">
                <h2>시간대별 로그</h2>
                <div className="logs__legend">
                  {['error', 'warn', 'info', 'debug'].map((k) => (
                    <span key={k}>
                      <i className={`dot dot--${k}`} /> {LEVEL_LABEL[k]}
                    </span>
                  ))}
                </div>
              </div>
              <LogChart
                buckets={stats.buckets}
                step={stats.step}
                onSelect={(b) =>
                  update({ range: 'custom', from: b.start, to: b.start + stats.step })
                }
              />
            </section>

            <section className="logs__card">
              <div className="logs__card-head">
                <h2>많이 발생한 에러</h2>
              </div>
              {stats.topErrors.length === 0 ? (
                <p className="ws-muted logs__none">이 범위에는 에러가 없어요.</p>
              ) : (
                <ol className="top-errors">
                  {stats.topErrors.map((e) => (
                    <li key={`${e.service}-${e.message}`}>
                      <button
                        type="button"
                        onClick={() =>
                          update({ q: e.message, levels: ['error'], services: [e.service] })
                        }
                        title="이 에러만 보기"
                      >
                        <span className="top-errors__msg">{e.message}</span>
                        <span className="top-errors__meta">
                          {e.service} · 마지막 {formatClock(e.lastTs)}
                        </span>
                        <b>{e.count.toLocaleString()}</b>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {/* ── 로그 목록 ── */}
          <section className="logs__card logs__list-card">
            <div className="logs__card-head">
              <h2>
                로그 <span className="add-group__count">{data.total.toLocaleString()}건</span>
              </h2>
              <span className="ws-muted">최신순</span>
            </div>

            {data.entries.length === 0 ? (
              <p className="ws-muted logs__none">조건에 맞는 로그가 없어요.</p>
            ) : (
              <ul className="log-list">
                {data.entries.map((e) => (
                  <LogRow key={e.id} entry={e} onRequestId={(id) => update({ rid: id, q: null, levels: [] })} />
                ))}
              </ul>
            )}

            {data.nextCursor && (
              <div className="logs__more">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={loadMore}
                  disabled={moreLoading}
                >
                  {moreLoading
                    ? '불러오는 중…'
                    : `더 보기 (${data.entries.length.toLocaleString()} / ${data.total.toLocaleString()})`}
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Tile({ label, value, tone }) {
  return (
    <div className={`logs__tile${tone ? ` logs__tile--${tone}` : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// 목록에서 한 줄 요약으로 보여줄 필드
function summary(fields) {
  const parts = [];
  if (fields.status) parts.push(String(fields.status));
  if (fields.latency_ms !== undefined) parts.push(`${fields.latency_ms}ms`);
  if (fields.duration_ms !== undefined) parts.push(`${fields.duration_ms}ms`);
  return parts.join(' · ');
}

function LogRow({ entry, onRequestId }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const extra = summary(entry.fields);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(entry.raw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 클립보드 권한이 없으면 무시 */
    }
  };

  return (
    <li className={`log-row${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="log-row__main"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <ChevronRightIcon className="log-row__chevron" width={14} height={14} />
        <time className="log-row__ts" dateTime={new Date(entry.ts).toISOString()}>
          {formatTs(entry.ts)}
        </time>
        <span className={`level level--${entry.level}`}>{entry.level.toUpperCase()}</span>
        <span className="log-row__svc">{entry.service}</span>
        <span className="log-row__msg">
          {entry.message}
          {entry.fields.path && <span className="log-row__path"> {entry.fields.path}</span>}
        </span>
        {extra && <span className="log-row__extra">{extra}</span>}
      </button>

      {open && (
        <div className="log-row__detail">
          <dl className="log-fields">
            <div>
              <dt>namespace</dt>
              <dd>{entry.namespace}</dd>
            </div>
            <div>
              <dt>pod</dt>
              <dd>{entry.pod}</dd>
            </div>
            {Object.entries(entry.fields).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  {String(v)}
                  {k === 'request_id' && (
                    <button type="button" className="log-fields__action" onClick={() => onRequestId(v)}>
                      이 요청의 로그 모두 보기
                    </button>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <div className="log-raw">
            <div className="log-raw__head">
              <span>원본 로그</span>
              <button type="button" onClick={copy}>
                {copied ? '복사됨' : '복사'}
              </button>
            </div>
            <pre>{entry.raw}</pre>
          </div>
        </div>
      )}
    </li>
  );
}
