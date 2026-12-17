import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { updateProfile, connectGithub, disconnectGithub } from '../../api/auth.js';
import { getTheme, setTheme } from '../../utils/theme.js';
import { GitHubIcon, LogoutIcon, CheckIcon } from '../../components/Icons.jsx';

const PROVIDER_LABEL = { email: '이메일', github: 'GitHub' };

const THEMES = [
  { id: 'system', label: '시스템 설정' },
  { id: 'light', label: '라이트' },
  { id: 'dark', label: '다크' },
];

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="ws-page">
      <header className="ws-page__head">
        <span className="ws-page__emoji">⚙️</span>
        <h1>설정</h1>
        <p>프로필, GitHub 연동, 화면 테마를 관리합니다.</p>
      </header>

      <ProfileSection user={user} updateUser={updateUser} />
      <GithubSection user={user} updateUser={updateUser} />
      <ThemeSection />

      <section className="settings">
        <h2 className="settings__title">계정</h2>
        <div className="settings__row">
          <div>
            <strong>로그아웃</strong>
            <p>이 브라우저에서 로그아웃합니다.</p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            <LogoutIcon width={16} height={16} /> 로그아웃
          </button>
        </div>
      </section>
    </div>
  );
}

function ProfileSection({ user, updateUser }) {
  const [name, setName] = useState(user.name);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const trimmed = name.trim();
  const dirty = trimmed !== user.name;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaved(false);
    if (!trimmed) return setError('이름을 입력해 주세요.');
    if (trimmed.length > 20) return setError('이름은 20자 이하로 입력해 주세요.');
    setError('');
    setSaving(true);
    try {
      updateUser(await updateProfile(user, { name: trimmed }));
      setName(trimmed);
      setSaved(true);
    } catch (err) {
      setError(err.message || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="settings">
      <h2 className="settings__title">프로필</h2>

      <form className="settings__row settings__row--form" onSubmit={handleSubmit} noValidate>
        <label htmlFor="profile-name">
          <strong>이름</strong>
          <p>워크스페이스와 정리 문서에 표시되는 이름이에요.</p>
        </label>
        <div className="settings__control">
          <div className="settings__inline">
            <input
              id="profile-name"
              className="settings__input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
                setError('');
              }}
              aria-invalid={!!error}
              aria-describedby={error ? 'profile-name-error' : undefined}
              disabled={saving}
            />
            <button type="submit" className="btn btn--primary btn--sm" disabled={!dirty || saving}>
              {saving ? '저장 중…' : '저장'}
            </button>
          </div>
          {error && (
            <p id="profile-name-error" className="field__error">
              {error}
            </p>
          )}
          {saved && (
            <p className="settings__ok">
              <CheckIcon width={14} height={14} /> 저장했어요
            </p>
          )}
        </div>
      </form>

      <div className="settings__row">
        <div>
          <strong>{user.email ? '이메일' : 'GitHub 계정'}</strong>
          <p>로그인에 사용하는 계정이에요.</p>
        </div>
        <span className="settings__value">{user.email ?? user.github ?? '-'}</span>
      </div>

      <div className="settings__row">
        <div>
          <strong>로그인 방식</strong>
        </div>
        <span className="settings__value">{PROVIDER_LABEL[user.provider] ?? user.provider}</span>
      </div>
    </section>
  );
}

function GithubSection({ user, updateUser }) {
  const [busy, setBusy] = useState(false);
  // 백엔드 OAuth 콜백이 실패하면 ?github=error로 돌아옴
  const [searchParams] = useSearchParams();
  const [error, setError] = useState(() =>
    searchParams.get('github') === 'error' ? 'GitHub 연동에 실패했어요. 다시 시도해 주세요.' : '',
  );
  const connected = !!user.github;
  const locked = user.provider === 'github';

  const run = async (fn) => {
    setError('');
    setBusy(true);
    try {
      updateUser(await fn(user));
    } catch (err) {
      setError(err.message || '요청에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = () => {
    if (!window.confirm('GitHub 연동을 해제할까요? 워크스페이스의 레포 페이지가 보이지 않게 됩니다.')) return;
    run(disconnectGithub);
  };

  return (
    <section className="settings">
      <h2 className="settings__title">GitHub 연동</h2>
      <div className="settings__row">
        <div className="settings__github">
          <span className={`settings__gh-icon${connected ? ' is-on' : ''}`}>
            <GitHubIcon width={20} height={20} />
          </span>
          <div>
            <strong>{connected ? `@${user.github}` : '연동되지 않음'}</strong>
            <p>
              {connected
                ? '이 계정에서 참여 중인 레포가 워크스페이스에 표시돼요.'
                : 'GitHub을 연동하면 참여 중인 레포마다 페이지가 만들어져요.'}
            </p>
          </div>
        </div>

        {connected ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={handleDisconnect}
            disabled={busy || locked}
            title={locked ? 'GitHub로 가입한 계정은 연동을 해제할 수 없어요' : undefined}
          >
            {busy ? '해제 중…' : '연동 해제'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--github btn--sm"
            onClick={() => run(connectGithub)}
            disabled={busy}
          >
            <GitHubIcon width={16} height={16} /> {busy ? '연결 중…' : 'GitHub 연동'}
          </button>
        )}
      </div>
      {locked && <p className="settings__note">GitHub로 가입한 계정은 연동을 해제할 수 없어요.</p>}
      {error && <p className="field__error">{error}</p>}
    </section>
  );
}

function ThemeSection() {
  const [theme, setThemeState] = useState(getTheme);

  const choose = (id) => {
    setTheme(id);
    setThemeState(id);
  };

  return (
    <section className="settings">
      <h2 className="settings__title">화면</h2>
      <div className="settings__row">
        <div>
          <strong>테마</strong>
          <p>시스템 설정을 고르면 OS의 라이트/다크 모드를 따라가요.</p>
        </div>
        <div className="segmented" role="radiogroup" aria-label="테마">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              className="segmented__item"
              onClick={() => choose(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
