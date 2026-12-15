import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import Markdown from 'react-markdown';
import { getRepoItems } from '../../api/repos.js';
import { getDoc } from '../../api/docs.js';
import {
  PullRequestIcon,
  IssueIcon,
  NoteIcon,
  GitHubIcon,
  SearchIcon,
  ChevronRightIcon,
  ExternalIcon,
  PlusIcon,
} from '../../components/Icons.jsx';
import { toTag } from '../../utils/validation.js';

const TABS = [
  { id: 'all', label: '전체' },
  { id: 'pr', label: 'Pull Requests' },
  { id: 'issue', label: 'Issues' },
];

const STATE_LABEL = { open: '진행 중', merged: '머지됨', closed: '닫힘', resolved: '해결됨' };
const TYPE_ICON = { pr: PullRequestIcon, issue: IssueIcon, doc: NoteIcon };

// 백엔드의 GitHub Issue·PR 응답을 ItemRow가 쓰는 형태로 맞춤
const githubToItem = ({ body, ...item }) => ({
  ...item,
  key: `${item.type}-${item.number}`,
  env: [],
  content: body,
  // 서버 시간(UTC)을 로컬 날짜 YYYY-MM-DD로
  updatedAt: new Date(item.updatedAt).toLocaleDateString('sv-SE'),
});

export default function RepoPage() {
  const { owner, name } = useParams();
  const id = `${owner}/${name}`;
  const { user, repos, loading, reposError, unlinkIfExpired } = useOutletContext();

  // GitHub에서 참여 중인 레포만 접근 가능
  const repo = repos.find((r) => r.id === id);

  if (loading) return <div className="ws-page ws-muted">불러오는 중…</div>;

  if (!user.github || reposError) {
    return (
      <div className="ws-page">
        <div className="ws-empty">
          <h3>{user.github ? '레포를 불러오지 못했어요' : 'GitHub 계정을 연동해 주세요'}</h3>
          <p>{reposError || '레포 페이지를 보려면 GitHub 연동이 필요해요.'}</p>
          {!user.github && (
            <Link to="/mypage/settings" className="btn btn--primary btn--sm">
              설정에서 연동하기
            </Link>
          )}
        </div>
      </div>
    );
  }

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

  // 레포가 바뀌면 탭·필터 상태를 초기화하도록 key로 새로 마운트
  return <RepoView key={id} repo={repo} unlinkIfExpired={unlinkIfExpired} />;
}

function RepoView({ repo, unlinkIfExpired }) {
  const id = repo.id;
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');

  useEffect(() => {
    let alive = true;
    getRepoItems(id)
      .then((gh) => alive && setItems(gh.map(githubToItem)))
      .catch((err) => {
        if (!alive) return;
        setError(err.message);
        unlinkIfExpired(err);
      });
    return () => {
      alive = false;
    };
    // unlinkIfExpired는 user가 바뀔 때마다 새로 만들어지므로 제외
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <div className="ws-page">
      <header className="ws-page__head">
        <span className="ws-page__emoji">{repo.emoji}</span>
        <p className="repo-head__path">
          <a href={repo.url} target="_blank" rel="noreferrer">
            <GitHubIcon width={15} height={15} /> {repo.id}
          </a>
        </p>
        <div className="repo-head__title">
          <h1>{repo.name}</h1>
          <Link to="/mypage/docs/new" className="btn btn--primary btn--sm">
            <PlusIcon width={16} height={16} /> 새 글 쓰기
          </Link>
        </div>
        <p>{repo.description}</p>

        <dl className="props">
          <div>
            <dt>개발 환경</dt>
            <dd className="props__chips">
              {/* 칩을 누르면 그 환경 태그가 체크된 해결 기록 목록으로 이동 */}
              {repo.env.map((e) => {
                const tag = toTag(e);
                return tag ? (
                  <Link
                    key={e}
                    to={`/mypage/docs?${new URLSearchParams({ tags: tag })}`}
                    className="chip chip--link"
                    title={`${e} 환경의 해결 기록 보기`}
                  >
                    {e}
                  </Link>
                ) : (
                  <span key={e} className="chip">
                    {e}
                  </span>
                );
              })}
            </dd>
          </div>
          <div>
            <dt>언어</dt>
            <dd>{repo.language || '-'}</dd>
          </div>
        </dl>
      </header>

      {error ? (
        <p className="login__alert" role="alert">
          {error}
        </p>
      ) : (
        <RepoItems items={items} tab={tab} setTab={setTab} />
      )}
    </div>
  );
}

function RepoItems({ items, tab, setTab }) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState('all');

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => tab === 'all' || i.type === tab)
      .filter((i) => state === 'all' || (state === 'open' ? i.state === 'open' : i.state !== 'open'))
      .filter(
        (i) =>
          !q ||
          [i.title, `#${i.number}`, i.author, ...i.labels, i.content].join(' ').toLowerCase().includes(q),
      );
  }, [items, tab, query, state]);

  if (!items) return <p className="ws-muted">Issue와 PR을 불러오는 중…</p>;

  const count = (t) => (t === 'all' ? items.length : items.filter((i) => i.type === t).length);

  return (
    <section className="items">
      <div className="tabs" role="tablist" id="repo-tabs">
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
            placeholder="제목, 번호, 작성자, 라벨, 본문 검색"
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

      {filtered.length === 0 ? (
        <p className="ws-muted">조건에 맞는 항목이 없어요.</p>
      ) : (
        <ul className="item-list">
          {filtered.map((item) => (
            <ItemRow key={item.key} item={item} />
          ))}
        </ul>
      )}
    </section>
  );
}

// 해결 기록 목록(DocsPage)에서도 함께 사용
export function ItemRow({ item, onDelete }) {
  const [open, setOpen] = useState(false);
  // 해결 기록 목록 응답에는 본문이 없어서 처음 펼칠 때 불러옴 (undefined: 안 불러옴, null: 불러오는 중)
  const [content, setContent] = useState(item.content);
  const toggle = () => {
    setOpen((v) => !v);
    if (item.type !== 'doc' || content !== undefined) return;
    setContent(null);
    getDoc(item.id)
      .then((doc) => setContent(doc?.content ?? ''))
      .catch((err) => {
        setContent(undefined); // 다시 펼치면 재시도
        window.alert(err.message || '본문을 불러오지 못했어요.');
      });
  };
  const Icon = TYPE_ICON[item.type];

  return (
    <li className={`item${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="item__row"
        onClick={toggle}
        aria-expanded={open}
      >
        <ChevronRightIcon className="item__chevron" width={16} height={16} />
        <span
          className={`item__icon item__icon--${item.type === 'doc' ? 'doc' : item.state}`}
          title={item.type === 'doc' ? '작성한 글' : STATE_LABEL[item.state]}
        >
          <Icon width={16} height={16} />
        </span>
        <span className="item__title">
          {item.title}
          {item.number && <span className="item__num">#{item.number}</span>}
        </span>
        <span className="item__meta">
          {item.state && <span className={`state state--${item.state}`}>{STATE_LABEL[item.state]}</span>}
        </span>
      </button>

      {open && (
        <div className="item__body">
          {(item.env.length > 0 || item.labels.length > 0) && (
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
          )}

          {content === null && <p className="item__memo ws-muted">불러오는 중…</p>}
          {content && (
            <div className="item__md">
              {/* GitHub 템플릿의 <!-- 안내 주석 -->이 글자로 보이지 않도록 HTML은 건너뜀 */}
              <Markdown skipHtml={item.type !== 'doc'}>{content}</Markdown>
            </div>
          )}

          <footer className="item__foot">
            <span>
              {[item.author, item.updatedAt].filter(Boolean).join(' · ')}
            </span>
            {item.type === 'doc' ? (
              <span className="item__actions">
                <Link to={`/mypage/docs/${item.id}/edit`}>수정</Link>
                <button type="button" onClick={() => onDelete(item)}>
                  삭제
                </button>
              </span>
            ) : (
              <a href={item.url} target="_blank" rel="noreferrer">
                GitHub에서 보기 <ExternalIcon width={14} height={14} />
              </a>
            )}
          </footer>
        </div>
      )}
    </li>
  );
}
