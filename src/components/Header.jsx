import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { UserIcon, HomeIcon, LogoutIcon } from './Icons.jsx';
import { SERVICE_NAME } from '../config.js';
import './Header.css';

export default function Header() {
  const { isLoggedIn, user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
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
            <UserMenu
              user={user}
              onLogout={() => {
                logout();
                navigate('/');
              }}
            />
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

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { pathname } = useLocation();

  // 페이지 이동 시 닫기
  useEffect(() => setOpen(false), [pathname]);

  // 바깥 클릭 · Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="header__user"
        aria-label="사용자 메뉴"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <UserIcon width={20} height={20} />
      </button>

      {open && (
        <div className="user-menu__panel" role="menu">
          <div className="user-menu__who">
            <strong>{user?.name ?? '사용자'}</strong>
            {user?.email && <span>{user.email}</span>}
          </div>
          <Link to="/mypage" className="user-menu__item" role="menuitem">
            <HomeIcon width={16} height={16} /> 내 워크스페이스
          </Link>
          <button type="button" className="user-menu__item" role="menuitem" onClick={onLogout}>
            <LogoutIcon width={16} height={16} /> 로그아웃
          </button>
        </div>
      )}
    </div>
  );
}
