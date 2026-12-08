import { useEffect, useRef, useState } from 'react';
import { formatTick, formatRange } from './format.js';

// 아래에서 위로 쌓는 순서. 에러가 맨 위에 와서 눈에 띄도록 함
const STACK = ['info', 'debug', 'warn', 'error'];
export const LEVEL_LABEL = { error: '에러', warn: '경고', info: '정보', debug: '디버그' };

const HEIGHT = 200;
const PAD = { top: 12, right: 8, bottom: 24, left: 40 };

// 보기 좋은 축 최댓값 (1, 2, 5 × 10^n)
function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((m) => m * p).find((n) => n >= v);
}

/**
 * 시간대별 로그 수 누적 막대 차트.
 * 막대를 누르면 그 구간으로 좁혀 보기(onSelect).
 */
export default function LogChart({ buckets, step, onSelect }) {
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

  const totals = buckets.map((b) => STACK.reduce((n, k) => n + b[k], 0));
  const max = niceMax(Math.max(0, ...totals));
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const slot = buckets.length ? innerW / buckets.length : 0;
  const barW = Math.max(1, slot - Math.min(4, slot * 0.25));
  const y = (v) => PAD.top + innerH - (v / max) * innerH;

  // x축 라벨은 6개 안팎
  const every = Math.max(1, Math.ceil(buckets.length / 6));
  const peak = Math.max(0, ...totals);

  return (
    <div className="log-chart" ref={wrapRef}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`시간대별 로그 수. 구간 ${buckets.length}개, 가장 많은 구간 ${peak}건`}
          onMouseLeave={() => setHover(null)}
        >
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line
                className="log-chart__grid"
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(max * f)}
                y2={y(max * f)}
              />
              <text className="log-chart__ylabel" x={PAD.left - 8} y={y(max * f)} dy="0.32em">
                {Math.round(max * f).toLocaleString()}
              </text>
            </g>
          ))}

          {buckets.map((b, i) => {
            const x = PAD.left + i * slot + (slot - barW) / 2;
            let acc = 0;
            return (
              <g
                key={b.start}
                className={`log-chart__bar${hover === i ? ' is-hover' : ''}`}
                onMouseEnter={() => setHover(i)}
                onClick={() => onSelect?.(b)}
              >
                {/* 막대 사이 빈 곳도 눌리도록 투명한 영역 */}
                <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} fill="transparent" />
                {STACK.map((k) => {
                  if (!b[k]) return null;
                  const y0 = y(acc);
                  acc += b[k];
                  const y1 = y(acc);
                  return (
                    <rect
                      key={k}
                      className={`log-chart__seg log-chart__seg--${k}`}
                      x={x}
                      y={y1}
                      width={barW}
                      height={Math.max(0, y0 - y1)}
                    />
                  );
                })}
              </g>
            );
          })}

          {buckets.map((b, i) =>
            i % every === 0 ? (
              <text
                key={b.start}
                className="log-chart__xlabel"
                x={PAD.left + i * slot + slot / 2}
                y={HEIGHT - 6}
              >
                {formatTick(b.start, step)}
              </text>
            ) : null,
          )}
        </svg>
      )}

      {hover !== null && buckets[hover] && (
        <div
          className="log-chart__tip"
          style={{
            left: Math.min(
              Math.max(PAD.left + hover * slot + slot / 2, 90),
              Math.max(90, width - 90),
            ),
          }}
        >
          <strong>{formatRange(buckets[hover].start, buckets[hover].start + step)}</strong>
          {['error', 'warn', 'info', 'debug'].map((k) => (
            <span key={k} className="log-chart__tip-row">
              <i className={`dot dot--${k}`} /> {LEVEL_LABEL[k]}
              <b>{buckets[hover][k].toLocaleString()}</b>
            </span>
          ))}
          <em>눌러서 이 구간만 보기</em>
        </div>
      )}
    </div>
  );
}
