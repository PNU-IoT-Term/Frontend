import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { isAdmin } from '../../api/auth.js';
import { ShieldIcon } from '../../components/Icons.jsx';
import './Admin.css';

/**
 * 관리자 페이지 공통 레이아웃.
 * 여기서 막는 것은 화면 표시용이고, 실제 접근 제어는 로깅 백엔드가 요청마다 관리자 여부를 확인해야 한다.
 */
export default function AdminLayout() {
  const { user, isLoggedIn } = useAuth();
  const location = useLocation();

  if (!isLoggedIn) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  if (!isAdmin(user)) {
    return (
      <div className="admin-denied">
        <ShieldIcon width={32} height={32} />
        <h1>관리자만 볼 수 있는 페이지예요</h1>
        <p>로그·지표 조회는 관리자 권한이 있는 계정으로 로그인해야 해요.</p>
        <Link to="/mypage" className="btn btn--ghost btn--sm">
          워크스페이스로 돌아가기
        </Link>
      </div>
    );
  }

  return (
    <div className="admin">
      <div className="admin__bar">
        <div className="container admin__bar-inner">
          <span className="admin__badge">
            <ShieldIcon width={14} height={14} /> 관리자
          </span>
          <nav className="admin__tabs" aria-label="관리자 메뉴">
            <NavLink to="/admin/logs">로그</NavLink>
            <NavLink to="/admin/metrics">지표</NavLink>
          </nav>
        </div>
      </div>
      <div className="container admin__body">
        <Outlet />
      </div>
    </div>
  );
}
