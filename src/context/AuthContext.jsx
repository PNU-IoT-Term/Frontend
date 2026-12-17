import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { fetchCurrentUser, logout as requestLogout } from '../api/auth.js';

const AuthContext = createContext(null);

// 목업 로그인이 남긴 값. mock_users에는 비밀번호가 그대로 들어 있어 지움
const LEGACY_KEYS = ['auth_user', 'mock_users', 'mock_account_overrides'];

/**
 * 인증 상태 관리. 로그인 여부는 백엔드의 쿠키 세션을 따르고, 브라우저에는 저장하지 않는다.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined: 확인 중, null: 로그아웃
  const [sessionExpired, setSessionExpired] = useState(false);

  const login = useCallback((nextUser) => {
    setUser(nextUser);
    setSessionExpired(false);
  }, []);

  // 쿠키를 지우지 못했으면 새로고침 때 다시 로그인되므로, 로그아웃된 것처럼 보이지 않게 함
  const logout = useCallback(async () => {
    try {
      await requestLogout();
      setUser(null);
    } catch {
      window.alert('로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }, []);

  // API가 401이면 로그인 화면으로 보냄 (각 레이아웃이 user가 없으면 /login으로 이동)
  const logoutIfExpired = useCallback((err) => {
    if (err.status !== 401) return;
    setUser(null);
    setSessionExpired(true);
  }, []);

  // 앱을 열 때(새로고침, GitHub OAuth에서 돌아온 직후 포함) 쿠키로 로그인 상태를 확인
  useEffect(() => {
    try {
      LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      /* 무시 */
    }
    fetchCurrentUser().then(setUser, () => setUser(null));
  }, []);

  // 확인 전에 그리면 로그인한 사용자도 새로고침 때 /login으로 튕김
  if (user === undefined) return null;

  // 설정 화면에서 프로필·GitHub 연동이 바뀌었을 때 현재 사용자 정보 갱신
  const updateUser = setUser;

  return (
    <AuthContext.Provider
      value={{ user, isLoggedIn: !!user, sessionExpired, login, logout, logoutIfExpired, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
