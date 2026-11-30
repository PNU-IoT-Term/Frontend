import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { GitHubIcon } from '../components/Icons.jsx';

// 임시 로그인 페이지: 실제 GitHub OAuth 연동 전까지 버튼 클릭 시 바로 로그인 상태가 됩니다.
export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = () => {
    login({ name: '테스트 사용자' });
    navigate('/');
  };

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 420, textAlign: 'center' }}>
        <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: 24 }}>로그인</h2>
        <button type="button" className="btn btn--primary" style={{ width: '100%' }} onClick={handleLogin}>
          <GitHubIcon width={18} height={18} /> GitHub로 로그인
        </button>
      </div>
    </section>
  );
}
