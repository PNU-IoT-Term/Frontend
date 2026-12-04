import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom';
import { getRepoItems, getRepoMembers } from '../../api/repos.js';
import { listDocs, deleteDoc } from '../../api/docs.js';
import { accountKey } from '../../api/auth.js';
import {
  PullRequestIcon,
  IssueIcon,
  NoteIcon,
  TeamIcon,
  GitHubIcon,
  SearchIcon,
  ChevronRightIcon,
  ExternalIcon,
  ShieldIcon,
  PlusIcon,
} from '../../components/Icons.jsx';
import Avatar from '../../components/Avatar.jsx';
import { repoPath } from './WorkspaceLayout.jsx';
import RepoMembers from './RepoMembers.jsx';

const TABS = [
  { id: 'all', label: '전체' },
  { id: 'doc', label: '작성한 글' },
  { id: 'pr', label: 'Pull Requests' },
  { id: 'issue', label: 'Issues' },
  { id: 'members', label: '멤버' },
];

const STATE_LABEL = { open: '진행 중', merged: '머지됨', closed: '닫힘', resolved: '해결됨' };
const TYPE_ICON = { pr: PullRequestIcon, issue: IssueIcon, doc: NoteIcon };

// 직접 작성한 글을 PR/Issue와 같은 목록 형태로 맞춤
const docToItem = (doc) => ({
  ...doc,
  key: `doc-${doc.id}`,
  type: 'doc',
  env: doc.tags ?? doc.env ?? [],
  labels: [],
  verified: 0,
});

export default function RepoPage() {
  const { owner, name } = useParams();
  const id = `${owner}/${name}`;
  const { user, repos, loading } = useOutletContext();
  const location = useLocation();

  // GitHub에서 참여 중인 레포만 접근 가능
  const repo = repos.find((r) => r.id === id);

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

  // 레포가 바뀌면 탭·필터 상태를 초기화하도록 key로 새로 마운트
  return <RepoView key={id} repo={repo} user={user} initialTab={location.state?.tab ?? 'all'} />;
}

function RepoView({ repo, user, initialTab }) {
  const id = repo.id;
  const [items, setItems] = useState(null);
  const [members, setMembers] = useState(null);
  const [tab, setTab] = useState(initialTab);

  const me = useMemo(() => ({ key: accountKey(user), github: user.github }), [user]);

  const load = useCallback(async () => {
    const [gh, docs] = await Promise.all([getRepoItems(id), listDocs(id)]);
    return [
      ...docs.map(docToItem),
      ...gh.map((i) => ({ ...i, key: `${i.type}-${i.number}` })),
    ];
  }, [id]);

  useEffect(() => {
    let alive = true;
    load().then((data) => alive && setItems(data));
    getRepoMembers(id).then((data) => alive && setMembers(data));
    return () => {
      alive = false;
    };
  }, [id, load]);

  const handleDelete = async (item) => {
    if (!window.confirm(`'${item.title}' 글을 삭제할까요?`)) return;
    try {
      await deleteDoc(id, user, item.id);
      setItems(await load());
    } catch (err) {
      window.alert(err.message || '삭제하지 못했어요.');
    }
  };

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
          <Link to={`${repoPath(id)}/new`} className="btn btn--primary btn--sm">
            <PlusIcon width={16} height={16} /> 새 글 쓰기
          </Link>
        </div>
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
              <button
                type="button"
                className="member-stack"
                onClick={() => {
                  setTab('members');
                  document.getElementById('repo-tabs')?.scrollIntoView({ behavior: 'smooth' });
                }}
                title="멤버 보기"
              >
                {members ? (
                  <span className="member-stack__avatars">
                    {members.slice(0, 5).map((m) => (
                      <Avatar key={m.login} name={m.name} seed={m.login} size={24} ring />
                    ))}
                  </span>
                ) : (
                  <TeamIcon width={15} height={15} />
                )}
                <span>{repo.members}명</span>
              </button>
            </dd>
          </div>
        </dl>
      </header>

      <RepoItems
        items={items}
        members={members}
        me={me}
        tab={tab}
        setTab={setTab}
        repoId={id}
        onDelete={handleDelete}
      />
    </div>
  );
}

function RepoItems({ items, members, me, tab, setTab, repoId, onDelete }) {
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
          [
            i.title,
            i.number ? `#${i.number}` : '',
            i.summary?.problem,
            i.summary?.cause,
            i.summary?.solution,
            i.content ?? '',
            i.body ?? '',
          ]
            .join(' ')
            .toLowerCase()
            .includes(q),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [items, tab, query, state, env]);

  if (!items) return <p className="ws-muted">정리된 내용을 불러오는 중…</p>;

  const count = (t) =>
    t === 'members'
      ? (members?.length ?? 0)
      : t === 'all'
        ? items.length
        : items.filter((i) => i.type === t).length;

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

      {tab === 'members' ? (
        <RepoMembers members={members} items={items} me={me} />
      ) : (
        <>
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

          {envOptions.length > 0 && (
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
          )}

          {filtered.length === 0 ? (
            tab === 'doc' && count('doc') === 0 ? (
              <div className="ws-empty">
                <NoteIcon width={28} height={28} />
                <h3>아직 작성한 글이 없어요</h3>
                <p>이 레포에서 겪은 문제와 해결 과정을 직접 기록해 보세요.</p>
                <Link to={`${repoPath(repoId)}/new`} className="btn btn--primary btn--sm">
                  새 글 쓰기
                </Link>
              </div>
            ) : (
              <p className="ws-muted">조건에 맞는 항목이 없어요.</p>
            )
          ) : (
            <ul className="item-list">
              {filtered.map((item) => (
                <ItemRow
                  key={item.key}
                  item={item}
                  repoId={repoId}
                  mine={item.type === 'doc' && item.authorKey === me.key}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function ItemRow({ item, repoId, mine, onDelete }) {
  const [open, setOpen] = useState(false);
  const Icon = TYPE_ICON[item.type];
  const { problem, cause, solution } = item.summary ?? {};

  return (
    <li className={`item${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="item__row"
        onClick={() => setOpen((v) => !v)}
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

          {item.summary && (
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
          )}

          {item.content && <p className="item__memo">{item.content}</p>}

          {item.body && <p className="item__memo">{item.body}</p>}

          <footer className="item__foot">
            <span>
              {item.author} · {item.updatedAt}
              {item.related.length > 0 && <> · 관련 {item.related.map((n) => `#${n}`).join(', ')}</>}
            </span>
            {item.type === 'doc' ? (
              mine && (
                <span className="item__actions">
                  <Link to={`${repoPath(repoId)}/docs/${item.id}/edit`}>수정</Link>
                  <button type="button" onClick={() => onDelete(item)}>
                    삭제
                  </button>
                </span>
              )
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
