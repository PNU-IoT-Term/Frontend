import { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);
const STORAGE_KEY = 'auth_user';

function loadUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * 임시 인증 상태 관리.
 * 백엔드(GitHub OAuth 등)가 준비되면 login/logout 내부만 실제 API 호출로 교체하면 됩니다.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadUser);

  const login = useCallback((nextUser = { name: '게스트' }) => {
    setUser(nextUser);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
      /* 저장 실패는 무시 */
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* 무시 */
    }
  }, []);

  // 설정 화면에서 프로필·GitHub 연동이 바뀌었을 때 현재 사용자 정보 갱신
  const updateUser = login;

  return (
    <AuthContext.Provider value={{ user, isLoggedIn: !!user, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
