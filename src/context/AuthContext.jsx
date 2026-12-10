import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { fetchGithubLogin, endGithubSession } from '../api/auth.js';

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
 * 인증 상태 관리. 사용자 정보는 localStorage에 두고, GitHub 연동 여부만 백엔드 세션을 따른다.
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

  // GitHub 세션을 먼저 끊어야 다음 새로고침 때 자동으로 다시 로그인되지 않음
  const logout = useCallback(() => {
    endGithubSession().finally(() => {
      setUser(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* 무시 */
      }
    });
  }, []);

  // 앱을 열 때(새로고침, GitHub OAuth에서 돌아온 직후 포함) 백엔드 세션 기준으로 연동 상태를 맞춤
  useEffect(() => {
    fetchGithubLogin().then((github) => {
      if (github === undefined) return;
      const current = loadUser();
      if (current) {
        if (current.github !== github) login({ ...current, github });
      } else if (github) {
        // GitHub로 로그인하고 돌아온 경우
        login({ name: github, github, role: 'member', provider: 'github' });
      }
    });
  }, [login]);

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
