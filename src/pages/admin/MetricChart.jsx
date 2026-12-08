import { useEffect, useRef, useState } from 'react';
import { formatTick, formatRange } from './format.js';

const HEIGHT = 180;
const PAD = { top: 12, right: 12, bottom: 24, left: 52 };

// 보기 좋은 축 최댓값 (1, 2, 5 × 10^n). 값이 없으면 min
function niceMax(v, min) {
  if (!(v > 0)) return min;
  const p = 10 ** Math.floor(Math.log10(v));
  return Math.max(min, [1, 2, 5, 10].map((m) => m * p).find((n) => n >= v));
}

/**
 * 서비스별 선 그래프 하나.
 * - 색은 서비스(전체 목록에서의 순서)를 따라감. 필터로 일부를 꺼도 색이 바뀌지 않음
 * - 마우스를 올리면 세로선과 구간 값, 누르면 onSelect(구간 시작)
 */
export default function MetricChart({ points, step, services, colorOf, format, minMax = 1, label, onSelect }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = points.flatMap((p) => services.map((s) => p.values[s])).filter((v) => v != null);
  const max = niceMax(Math.max(0, ...values), minMax);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const n = points.length;
  const x = (i) => PAD.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v) => PAD.top + innerH - (v / max) * innerH;

  // 값이 없는 구간은 선을 끊음
  const pathOf = (s) => {
    let d = '';
    let pen = false;
    points.forEach((p, i) => {
      const v = p.values[s];
      if (v == null) {
        pen = false;
        return;
      }
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const onMove = (e) => {
    if (!n) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left - PAD.left) / (innerW || 1);
    setHover(Math.min(n - 1, Math.max(0, Math.round(rel * (n - 1)))));
  };

  const every = Math.max(1, Math.ceil(n / 5));
  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="metric-chart" ref={wrapRef}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={label}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          onClick={() => hp && onSelect?.(hp.start)}
        >
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line className="log-chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(max * f)} y2={y(max * f)} />
              <text className="log-chart__ylabel" x={PAD.left - 8} y={y(max * f)} dy="0.32em">
                {format(max * f, true)}
              </text>
            </g>
          ))}

          {points.map((p, i) =>
            i % every === 0 ? (
              <text key={p.start} className="log-chart__xlabel" x={x(i)} y={HEIGHT - 6}>
                {formatTick(p.start, step)}
              </text>
            ) : null,
          )}

          {hp && <line className="metric-chart__cross" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} />}

          {services.map((s) => (
            <path key={s} className={`metric-chart__line series--${colorOf(s)}`} d={pathOf(s)} />
          ))}

          {/* 점이 하나뿐인 구간(앞뒤가 비어 있음)은 선이 안 그려지니 점으로 */}
          {services.map((s) =>
            points.map((p, i) => {
              const v = p.values[s];
              const alone = v != null && points[i - 1]?.values[s] == null && points[i + 1]?.values[s] == null;
              return alone ? (
                <circle key={`${s}-${p.start}`} className={`metric-chart__dot series--${colorOf(s)}`} cx={x(i)} cy={y(v)} r={3} />
              ) : null;
            }),
          )}

          {hp &&
            services.map((s) =>
              hp.values[s] == null ? null : (
                <circle
                  key={s}
                  className={`metric-chart__marker series--${colorOf(s)}`}
                  cx={x(hover)}
                  cy={y(hp.values[s])}
                  r={4}
                />
              ),
            )}

          {/* 마우스가 닿는 영역 */}
          <rect x={PAD.left} y={PAD.top} width={innerW} height={innerH} fill="transparent" className="metric-chart__hit" />
        </svg>
      )}

      {hp && (
        <div
          className="log-chart__tip"
          style={{ left: Math.min(Math.max(x(hover), 95), Math.max(95, width - 95)) }}
        >
          <strong>{formatRange(hp.start, hp.start + step)}</strong>
          {services.map((s) => (
            <span key={s} className="log-chart__tip-row">
              <i className={`dot series--${colorOf(s)}`} /> {s}
              <b>{hp.values[s] == null ? '–' : format(hp.values[s])}</b>
            </span>
          ))}
          <em>눌러서 이 구간 로그 보기</em>
        </div>
      )}
    </div>
  );
}
