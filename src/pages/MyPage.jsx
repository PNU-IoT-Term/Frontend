import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// 임시 사용자 페이지: 추후 내 문서, 소속 팀, GitHub 연동 정보 등으로 채울 예정
export default function MyPage() {
  const { user, isLoggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!isLoggedIn) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <section className="section">
      <div className="container">
        <h2 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{user.name}님의 페이지</h2>
        <p style={{ color: 'var(--text-muted)', margin: '8px 0 24px' }}>준비 중입니다.</p>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            logout();
            navigate('/');
          }}
        >
          로그아웃
        </button>
      </div>
    </section>
  );
}
