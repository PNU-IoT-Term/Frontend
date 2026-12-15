import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import {
  listGithubRepos,
  addToWorkspace,
  removeFromWorkspace,
  createRepoPage,
} from '../../api/repos.js';
import { GitHubIcon, PlusIcon, LockIcon } from '../../components/Icons.jsx';
import TagInput from '../../components/TagInput.jsx';
import { repoPath } from './WorkspaceLayout.jsx';

const EMOJIS = ['📦', '🛒', '🖥️', '📱', '☁️', '🛠️', '🧪', '📊', '🔐', '🤖', '📡', '📚'];

/**
 * GitHub에서 소속된 레포 중 골라 워크스페이스에 추가.
 * - 페이지가 이미 있으면 워크스페이스에 추가만
 * - 페이지가 없으면 새로 만들고 워크스페이스에 추가
 */
export default function AddRepoPage() {
  const { user, refreshRepos, unlinkIfExpired } = useOutletContext();
  const navigate = useNavigate();
  const [repos, setRepos] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [openForm, setOpenForm] = useState(null); // 페이지 만들기 폼을 연 레포 id
  const [error, setError] = useState('');

  const load = useCallback(async () => setRepos(await listGithubRepos(user)), [user]);

  useEffect(() => {
    if (!user.github) return;
    load().catch((err) => {
      setError(err.message);
      unlinkIfExpired(err);
    });
  }, [user.github, load, unlinkIfExpired]);

  const run = async (id, fn) => {
    setError('');
    setBusyId(id);
    try {
      await fn();
      await Promise.all([load(), refreshRepos()]);
      return true;
    } catch (err) {
      setError(err.message || '요청에 실패했어요.');
      unlinkIfExpired(err);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  // 사이드바 목록이 갱신된 뒤 새 페이지로 이동 (먼저 이동하면 '볼 수 없는 페이지'가 잠깐 보임)
  const handleCreate = async (repo, fields) => {
    const ok = await run(repo.id, () => createRepoPage(user, repo.id, fields));
    if (ok) navigate(repoPath(repo.id));
  };

  const handleRemove = (repo) => {
    if (
      !window.confirm(
        `${repo.name}을(를) 내 워크스페이스에서 뺄까요?\n페이지와 작성한 글은 팀원을 위해 그대로 남아요.`,
      )
    )
      return;
    run(repo.id, () => removeFromWorkspace(user, repo.id));
  };

  if (!user.github) {
    return (
      <div className="ws-page">
        <div className="ws-empty">
          <GitHubIcon width={28} height={28} />
          <h3>GitHub 계정을 먼저 연동해 주세요</h3>
          <p>연동한 GitHub 계정에서 소속된 레포를 골라 워크스페이스에 추가할 수 있어요.</p>
          <Link to="/mypage/settings" className="btn btn--primary btn--sm">
            설정에서 연동하기
          </Link>
        </div>
      </div>
    );
  }

  const available = repos?.filter((r) => !r.inWorkspace) ?? [];
  const added = repos?.filter((r) => r.inWorkspace) ?? [];

  return (
    <div className="ws-page">
      <header className="ws-page__head">
        <span className="ws-page__emoji">➕</span>
        <h1>레포 추가</h1>
        <p>
          연동된 GitHub 계정 <strong>@{user.github}</strong>에서 소속된 레포예요. 이미 팀원이 만든
          페이지는 바로 추가되고, 없으면 새 페이지를 만들 수 있어요.
        </p>
      </header>

      {error && (
        <p className="login__alert" role="alert">
          {error}
        </p>
      )}

      {!repos ? (
        !error && <p className="ws-muted">GitHub 레포를 불러오는 중…</p>
      ) : repos.length === 0 ? (
        <div className="ws-empty">
          <GitHubIcon width={28} height={28} />
          <h3>GitHub에서 소속된 레포가 없어요</h3>
          <p>GitHub 레포에 참여하면 여기에서 추가할 수 있어요.</p>
        </div>
      ) : (
        <>
          <section className="add-group">
            <h2 className="ws-h2">
              추가할 수 있는 레포 <span className="add-group__count">{available.length}</span>
            </h2>
            {available.length === 0 ? (
              <p className="ws-muted">모든 레포가 워크스페이스에 들어 있어요.</p>
            ) : (
              <ul className="gh-list">
                {available.map((r) => (
                  <li key={r.id} className="gh-repo">
                    <div className="gh-repo__row">
                      <RepoInfo repo={r} />
                      <span className={`page-badge${r.hasPage ? ' is-on' : ''}`}>
                        {r.hasPage ? '페이지 있음' : '페이지 없음'}
                      </span>
                      {r.hasPage ? (
                        <button
                          type="button"
                          className="btn btn--primary btn--xs"
                          onClick={() => run(r.id, () => addToWorkspace(user, r.id))}
                          disabled={busyId === r.id}
                        >
                          {busyId === r.id ? '추가 중…' : '워크스페이스에 추가'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--ghost btn--xs"
                          onClick={() => setOpenForm(openForm === r.id ? null : r.id)}
                          aria-expanded={openForm === r.id}
                          disabled={busyId === r.id}
                        >
                          <PlusIcon width={14} height={14} /> 페이지 만들기
                        </button>
                      )}
                    </div>
                    {openForm === r.id && (
                      <CreateForm
                        repo={r}
                        busy={busyId === r.id}
                        onCancel={() => setOpenForm(null)}
                        onSubmit={(fields) => handleCreate(r, fields)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {added.length > 0 && (
            <section className="add-group">
              <h2 className="ws-h2">
                워크스페이스에 있는 레포 <span className="add-group__count">{added.length}</span>
              </h2>
              <ul className="gh-list">
                {added.map((r) => (
                  <li key={r.id} className="gh-repo">
                    <div className="gh-repo__row">
                      <RepoInfo repo={r} />
                      <Link to={repoPath(r.id)} className="btn btn--ghost btn--xs">
                        열기
                      </Link>
                      <button
                        type="button"
                        className="gh-repo__remove"
                        onClick={() => handleRemove(r)}
                        disabled={busyId === r.id}
                      >
                        {busyId === r.id ? '빼는 중…' : '빼기'}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function RepoInfo({ repo }) {
  return (
    <div className="gh-repo__info">
      <span className="gh-repo__emoji">
        {repo.emoji ?? <GitHubIcon width={18} height={18} />}
      </span>
      <div className="gh-repo__text">
        <div className="gh-repo__name">
          <span>{repo.owner} /</span> <strong>{repo.name}</strong>
          {repo.private && (
            <span className="gh-repo__private" title="비공개 레포">
              <LockIcon width={12} height={12} /> 비공개
            </span>
          )}
        </div>
        <p>
          {repo.description || '설명 없음'}
          {repo.language && <span className="gh-repo__lang"> · {repo.language}</span>}
        </p>
      </div>
    </div>
  );
}

function CreateForm({ repo, busy, onCancel, onSubmit }) {
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [description, setDescription] = useState(repo.description ?? '');
  const [env, setEnv] = useState([]);
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!description.trim()) return setError('페이지 설명을 입력해 주세요.');
    if (description.trim().length > 100) return setError('설명은 100자 이하로 입력해 주세요.');
    onSubmit({ emoji, description, env });
  };

  return (
    <form className="create-form" onSubmit={submit} noValidate>
      <p className="create-form__lead">
        <strong>{repo.id}</strong> 페이지를 만들면 이 레포의 다른 팀원도 바로 추가할 수 있어요.
      </p>

      <dl className="props">
        <div>
          <dt>아이콘</dt>
          <dd>
            <div className="emoji-pick" role="radiogroup" aria-label="페이지 아이콘">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  role="radio"
                  aria-checked={emoji === e}
                  className="emoji-pick__item"
                  onClick={() => setEmoji(e)}
                >
                  {e}
                </button>
              ))}
            </div>
          </dd>
        </div>
        <div>
          <dt>설명</dt>
          <dd>
            <input
              className="settings__input create-form__desc"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError('');
              }}
              placeholder="이 레포가 어떤 프로젝트인지 한 줄로 적어 주세요"
              aria-label="페이지 설명"
              aria-invalid={!!error}
              maxLength={120}
            />
          </dd>
        </div>
        <div>
          <dt>개발 환경</dt>
          <dd>
            <TagInput
              values={env}
              onChange={setEnv}
              placeholder="예: React 18 입력 후 Enter"
              chipClassName="chip chip--env"
              label="개발 환경"
            />
          </dd>
        </div>
      </dl>

      {error && <p className="field__error">{error}</p>}

      <div className="create-form__actions">
        <button type="button" className="btn btn--ghost btn--xs" onClick={onCancel} disabled={busy}>
          취소
        </button>
        <button type="submit" className="btn btn--primary btn--xs" disabled={busy}>
          {busy ? '만드는 중…' : '페이지 만들고 추가'}
        </button>
      </div>
    </form>
  );
}
