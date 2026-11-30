import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { UserIcon } from './Icons.jsx';
import { SERVICE_NAME } from '../config.js';
import './Header.css';

export default function Header() {
  const { isLoggedIn, user } = useAuth();
  const { pathname } = useLocation();
  const onAuthPage = pathname === '/login' || pathname === '/signup';

  return (
    <header className="header">
      <div className="container header__inner">
        <Link to="/" className="header__logo">
          <img src="/favicon.svg" alt="" width="28" height="28" />
          <span>{SERVICE_NAME}</span>
        </Link>

        <nav className="header__nav" aria-label="주요 메뉴">
          <a href="/#problem">문제 정의</a>
          <a href="/#features">핵심 기능</a>
          <a href="/#compare">비교</a>
        </nav>

        <div className="header__actions">
          {isLoggedIn ? (
            <Link
              to="/mypage"
              className="header__user"
              aria-label={`${user?.name ?? '사용자'} 페이지로 이동`}
              title="마이페이지"
            >
              <UserIcon width={20} height={20} />
            </Link>
          ) : (
            !onAuthPage && (
              <Link to="/login" className="btn btn--primary btn--sm">
                로그인
              </Link>
            )
          )}
        </div>
      </div>
    </header>
  );
}
