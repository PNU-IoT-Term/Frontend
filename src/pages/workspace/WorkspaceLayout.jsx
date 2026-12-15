import { useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { listMyRepos } from '../../api/repos.js';
import {
  HomeIcon,
  LogoutIcon,
  UserIcon,
  SettingsIcon,
  PlusIcon,
  NoteIcon,
} from '../../components/Icons.jsx';
import './Workspace.css';

export const repoPath = (id) => `/mypage/repos/${id}`;

/**
 * 사용자 페이지(워크스페이스) 공통 레이아웃.
 * 노션처럼 왼쪽 사이드바에 GitHub에서 참여 중인 레포 페이지 목록, 오른쪽에 선택한 페이지 내용을 보여준다.
 * 하위 페이지는 useOutletContext()로 { user, repos, loading, reposError, ... }을 받는다.
 */
export default function WorkspaceLayout() {
  const { user, isLoggedIn, logout, updateUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const userKey = user?.email ?? user?.name;

  const [repos, setRepos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reposError, setReposError] = useState('');

  const github = user?.github;

  // GitHub 세션이 끊겼으면(401) 화면의 연동 상태도 해제해 다시 연동할 수 있게 함
  const unlinkIfExpired = useCallback(
    (err) => {
      if (err.status === 401) updateUser({ ...user, github: null });
    },
    [user, updateUser],
  );

  // 워크스페이스 레포 목록 다시 불러오기 (레포 추가·제거 후 사이드바 갱신용)
  const refreshRepos = useCallback(async () => {
    if (!user?.github) return setRepos([]);
    setRepos(await listMyRepos(user));
    setReposError('');
  }, [user]);

  // 레포는 GitHub 연동 계정 기준이므로, 연동되지 않았으면 비워 둠
  useEffect(() => {
    if (!userKey) return;
    if (!github) {
      setRepos([]);
      setReposError('');
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    listMyRepos(user)
      .then((data) => {
        if (!alive) return;
        setRepos(data);
        setReposError('');
      })
      .catch((err) => {
        if (!alive) return;
        setRepos([]);
        setReposError(err.message);
        unlinkIfExpired(err);
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // 이름 변경 등으로 user 객체만 바뀔 때는 다시 불러오지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey, github]);

  if (!isLoggedIn) {
    // 로그아웃 상태에서 GitHub 로그인에 실패하면 백엔드가 ?github=error로 여기에 보냄 → 로그인 화면에서 안내
    const githubError = new URLSearchParams(location.search).get('github') === 'error';
    return <Navigate to="/login" replace state={{ from: location.pathname, githubError }} />;
  }

  return (
    <div className="ws">
      <aside className="ws__side">
        <div className="ws__profile">
          <span className="ws__avatar">
            <UserIcon width={18} height={18} />
          </span>
          <div className="ws__who">
            <strong>{user.name}</strong>
            {user.email && <span>{user.email}</span>}
          </div>
        </div>

        <nav className="ws__nav">
          <NavLink to="/mypage" end className="ws__link">
            <HomeIcon width={18} height={18} /> 홈
          </NavLink>
          <NavLink to="/mypage/docs" className="ws__link">
            <NoteIcon width={18} height={18} /> 해결 기록
          </NavLink>
          <NavLink to="/mypage/settings" className="ws__link">
            <SettingsIcon width={18} height={18} /> 설정
          </NavLink>
        </nav>

        <div className="ws__section">
          <div className="ws__section-head">
            <span>내 레포 페이지</span>
            {github && (
              <NavLink
                to="/mypage/add"
                className="ws__icon-btn"
                aria-label="레포 추가"
                title="GitHub 레포 추가"
              >
                <PlusIcon width={16} height={16} />
              </NavLink>
            )}
          </div>

          {loading ? (
            <p className="ws__empty">불러오는 중…</p>
          ) : !github ? (
            <p className="ws__empty">GitHub 연동이 필요해요.</p>
          ) : reposError ? (
            <p className="ws__empty">{reposError}</p>
          ) : repos.length === 0 ? (
            <p className="ws__empty">아직 추가한 레포가 없어요.</p>
          ) : (
            <ul className="ws__pages">
              {repos.map((r) => (
                <li key={r.id}>
                  <NavLink to={repoPath(r.id)} className="ws__link ws__page" title={r.id}>
                    <span className="ws__emoji">{r.emoji}</span>
                    <span className="ws__page-name">{r.name}</span>
                    <span className="ws__page-owner">{r.owner}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          )}
          {!loading && github && (
            <NavLink to="/mypage/add" className="ws__link ws__add">
              <PlusIcon width={16} height={16} /> 레포 추가
            </NavLink>
          )}
        </div>

        <button
          type="button"
          className="ws__link ws__logout"
          onClick={() => {
            logout();
            navigate('/');
          }}
        >
          <LogoutIcon width={18} height={18} /> 로그아웃
        </button>
      </aside>

      <div className="ws__main">
        <Outlet context={{ user, repos, loading, reposError, refreshRepos, unlinkIfExpired }} />
      </div>
    </div>
  );
}
