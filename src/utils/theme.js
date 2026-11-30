// 화면 테마: 'system' | 'light' | 'dark'
// <html data-theme="light|dark">로 적용하고, 'system'이면 속성을 지워 OS 설정을 따름
const KEY = 'theme';

export function getTheme() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
  else delete root.dataset.theme;
}

export function setTheme(theme) {
  applyTheme(theme);
  try {
    if (theme === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    /* 저장 실패 시 이번 세션에서만 적용 */
  }
}
