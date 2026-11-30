import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { getRepoItems } from '../../api/repos.js';
import {
  PullRequestIcon,
  IssueIcon,
  TeamIcon,
  GitHubIcon,
  SearchIcon,
  ChevronRightIcon,
  ExternalIcon,
  ShieldIcon,
} from '../../components/Icons.jsx';

const TABS = [
  { id: 'all', label: '전체' },
  { id: 'pr', label: 'Pull Requests' },
  { id: 'issue', label: 'Issues' },
];

const STATE_LABEL = { open: '열림', merged: '머지됨', closed: '닫힘' };

export default function RepoPage() {
  const { owner, name } = useParams();
  const id = `${owner}/${name}`;
  const { repos, loading } = useOutletContext();

  // GitHub에서 참여 중인 레포만 접근 가능
  const repo = repos.find((r) => r.id === id);

  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!repo) return;
    let alive = true;
    setItems(null);
    getRepoItems(id).then((data) => alive && setItems(data));
    return () => {
      alive = false;
    };
  }, [id, repo]);

  if (loading) return <div className="ws-page ws-muted">불러오는 중…</div>;

  if (!repo) {
    return (
      <div className="ws-page">
        <div className="ws-empty">
          <h3>볼 수 없는 레포 페이지예요</h3>
          <p>
            <strong>{id}</strong>는 GitHub에서 참여 중인 레포가 아니거나 존재하지 않아요.
          </p>
          <Link to="/mypage" className="btn btn--ghost btn--sm">
            워크스페이스 홈으로
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ws-page">
      <header className="ws-page__head">
        <span className="ws-page__emoji">{repo.emoji}</span>
        <p className="repo-head__path">
          <a href={repo.url} target="_blank" rel="noreferrer">
            <GitHubIcon width={15} height={15} /> {repo.id}
          </a>
        </p>
        <h1>{repo.name}</h1>
        <p>{repo.description}</p>

        <dl className="props">
          <div>
            <dt>개발 환경</dt>
            <dd className="props__chips">
              {repo.env.map((e) => (
                <span key={e} className="chip">
                  {e}
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt>언어</dt>
            <dd>{repo.language}</dd>
          </div>
          <div>
            <dt>참여자</dt>
            <dd>
              <TeamIcon width={15} height={15} /> {repo.members}명
            </dd>
          </div>
        </dl>
      </header>

      <RepoItems key={id} items={items} />
    </div>
  );
}

function RepoItems({ items }) {
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [state, setState] = useState('all');
  const [env, setEnv] = useState(null);

  const envOptions = useMemo(
    () => [...new Set((items ?? []).flatMap((i) => i.env))].sort(),
    [items],
  );

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => tab === 'all' || i.type === tab)
      .filter((i) => state === 'all' || (state === 'open' ? i.state === 'open' : i.state !== 'open'))
      .filter((i) => !env || i.env.includes(env))
      .filter(
        (i) =>
          !q ||
          [i.title, `#${i.number}`, i.summary.problem, i.summary.cause, i.summary.solution]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [items, tab, query, state, env]);

  if (!items) return <p className="ws-muted">정리된 내용을 불러오는 중…</p>;

  const count = (t) => (t === 'all' ? items.length : items.filter((i) => i.type === t).length);

  return (
    <section className="items">
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className="tabs__tab"
            onClick={() => setTab(t.id)}
          >
            {t.label}
            <span className="tabs__count">{count(t.id)}</span>
          </button>
        ))}
      </div>

      <div className="items__filters">
        <label className="ws-search ws-search--sm">
          <SearchIcon width={16} height={16} />
          <input
            type="search"
            placeholder="제목, 번호, 문제·원인·해결 내용 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <select value={state} onChange={(e) => setState(e.target.value)} aria-label="상태 필터">
          <option value="all">모든 상태</option>
          <option value="open">진행 중</option>
          <option value="done">해결됨</option>
        </select>
      </div>

      <div className="env-filter" aria-label="개발 환경 필터">
        <button
          type="button"
          className={`env-filter__chip${env === null ? ' is-active' : ''}`}
          onClick={() => setEnv(null)}
        >
          모든 환경
        </button>
        {envOptions.map((e) => (
          <button
            key={e}
            type="button"
            className={`env-filter__chip${env === e ? ' is-active' : ''}`}
            onClick={() => setEnv(env === e ? null : e)}
          >
            {e}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="ws-muted">조건에 맞는 항목이 없어요.</p>
      ) : (
        <ul className="item-list">
          {filtered.map((item) => (
            <ItemRow key={`${item.type}-${item.number}`} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ItemRow({ item }) {
  const [open, setOpen] = useState(false);
  const Icon = item.type === 'pr' ? PullRequestIcon : IssueIcon;
  const { problem, cause, solution } = item.summary;

  return (
    <li className={`item${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="item__row"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <ChevronRightIcon className="item__chevron" width={16} height={16} />
        <span className={`item__icon item__icon--${item.state}`} title={STATE_LABEL[item.state]}>
          <Icon width={16} height={16} />
        </span>
        <span className="item__title">
          {item.title}
          <span className="item__num">#{item.number}</span>
        </span>
        <span className="item__meta">
          {item.verified > 0 && (
            <span className="badge badge--verified" title="팀 검증 횟수">
              <ShieldIcon width={13} height={13} /> {item.verified}
            </span>
          )}
          <span className={`state state--${item.state}`}>{STATE_LABEL[item.state]}</span>
        </span>
      </button>

      {open && (
        <div className="item__body">
          <div className="item__tags">
            {item.env.map((e) => (
              <span key={e} className="chip chip--env">
                {e}
              </span>
            ))}
            {item.labels.map((l) => (
              <span key={l} className="chip">
                {l}
              </span>
            ))}
          </div>

          <dl className="summary">
            <div>
              <dt>문제</dt>
              <dd>{problem}</dd>
            </div>
            <div>
              <dt>원인</dt>
              <dd>{cause || <em>분석 중</em>}</dd>
            </div>
            <div>
              <dt>해결</dt>
              <dd>{solution || <em>아직 해결되지 않았어요</em>}</dd>
            </div>
          </dl>

          <footer className="item__foot">
            <span>
              {item.author} · {item.updatedAt}
              {item.related.length > 0 && <> · 관련 {item.related.map((n) => `#${n}`).join(', ')}</>}
            </span>
            <a href={item.url} target="_blank" rel="noreferrer">
              GitHub에서 보기 <ExternalIcon width={14} height={14} />
            </a>
          </footer>
        </div>
      )}
    </li>
  );
}
