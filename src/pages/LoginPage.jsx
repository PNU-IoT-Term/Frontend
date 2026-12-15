import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { loginWithGithub, loginWithEmail, DEV_ACCOUNTS } from '../api/auth.js';
import { GitHubIcon } from '../components/Icons.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { EMAIL_RE } from '../utils/validation.js';

export default function LoginPage() {
  const { isLoggedIn, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // 로그인 후 기본 이동 위치는 워크스페이스. 보호된 페이지에서 왔다면 그 페이지로 복귀
  const redirectTo = location.state?.from ?? '/mypage';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState(
    location.state?.githubError ? 'GitHub 로그인에 실패했어요. 다시 시도해 주세요.' : '',
  );
  const [pending, setPending] = useState(null); // 'github' | 'email' | null

  if (isLoggedIn) return <Navigate to={redirectTo} replace />;

  const finish = (user) => {
    login(user);
    navigate(redirectTo, { replace: true });
  };

  const handleGithub = async () => {
    setSubmitError('');
    setPending('github');
    try {
      finish(await loginWithGithub());
    } catch (err) {
      setSubmitError(err.message || 'GitHub 로그인에 실패했습니다.');
      setPending(null);
    }
  };

  const validate = () => {
    const next = {};
    if (!email.trim()) next.email = '이메일을 입력해 주세요.';
    else if (!DEV_ACCOUNTS.some((a) => a.email === email.trim()) && !EMAIL_RE.test(email.trim()))
      next.email = '올바른 이메일 형식이 아닙니다.';
    if (!password) next.password = '비밀번호를 입력해 주세요.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setPending('email');
    try {
      finish(await loginWithEmail({ email: email.trim(), password }));
    } catch (err) {
      setSubmitError(err.message || '로그인에 실패했습니다.');
      setPending(null);
    }
  };

  const busy = pending !== null;

  return (
    <AuthLayout>
          <h2>로그인</h2>
          <p className="login__sub">GitHub 계정으로 시작하면 Issue와 PR을 바로 연결할 수 있어요.</p>

          <button
            type="button"
            className="btn btn--github login__full"
            onClick={handleGithub}
            disabled={busy}
          >
            <GitHubIcon width={20} height={20} />
            {pending === 'github' ? 'GitHub로 이동 중…' : 'GitHub로 계속하기'}
          </button>

          <div className="login__divider">
            <span>또는 이메일로 로그인</span>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="email">이메일</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                disabled={busy}
              />
              {errors.email && (
                <p id="email-error" className="field__error">
                  {errors.email}
                </p>
              )}
            </div>

            <div className="field">
              <div className="field__row">
                <label htmlFor="password">비밀번호</label>
                <a href="#" className="field__link" onClick={(e) => e.preventDefault()}>
                  비밀번호 찾기
                </a>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="비밀번호"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'password-error' : undefined}
                disabled={busy}
              />
              {errors.password && (
                <p id="password-error" className="field__error">
                  {errors.password}
                </p>
              )}
            </div>

            {submitError && (
              <p className="login__alert" role="alert">
                {submitError}
              </p>
            )}

            <button type="submit" className="btn btn--primary login__full" disabled={busy}>
              {pending === 'email' ? '로그인 중…' : '로그인'}
            </button>
          </form>

          <p className="login__signup">
            아직 계정이 없나요? <Link to="/signup">회원가입</Link>
          </p>

          {import.meta.env.DEV &&
            DEV_ACCOUNTS.map((a) => (
              <div key={a.email} className="login__test">
                <span>
                  {a.role === 'admin' ? '관리자 계정' : '테스트 계정'} · <code>{a.email}</code> /{' '}
                  <code>{a.password}</code>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail(a.email);
                    setPassword(a.password);
                    setErrors({});
                    setSubmitError('');
                  }}
                  disabled={busy}
                >
                  자동 입력
                </button>
              </div>
            ))}
    </AuthLayout>
  );
}
