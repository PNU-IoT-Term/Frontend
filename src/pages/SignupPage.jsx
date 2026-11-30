import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { loginWithGithub, signupWithEmail } from '../api/auth.js';
import { GitHubIcon, CheckIcon } from '../components/Icons.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { EMAIL_RE, PASSWORD_RULES, isValidPassword } from '../utils/validation.js';

const INITIAL = { name: '', email: '', password: '', passwordConfirm: '', agree: false };

export default function SignupPage() {
  const { isLoggedIn, login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [pending, setPending] = useState(null); // 'github' | 'email' | null

  if (isLoggedIn) return <Navigate to="/mypage" replace />;

  const busy = pending !== null;

  const update = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const finish = (user) => {
    login(user);
    navigate('/mypage', { replace: true });
  };

  const handleGithub = async () => {
    setSubmitError('');
    setPending('github');
    try {
      finish(await loginWithGithub());
    } catch (err) {
      setSubmitError(err.message || 'GitHub 가입에 실패했습니다.');
      setPending(null);
    }
  };

  const validate = () => {
    const next = {};
    const name = form.name.trim();
    const email = form.email.trim();

    if (!name) next.name = '이름을 입력해 주세요.';
    else if (name.length > 20) next.name = '이름은 20자 이하로 입력해 주세요.';

    if (!email) next.email = '이메일을 입력해 주세요.';
    else if (!EMAIL_RE.test(email)) next.email = '올바른 이메일 형식이 아닙니다.';

    if (!form.password) next.password = '비밀번호를 입력해 주세요.';
    else if (!isValidPassword(form.password)) next.password = '비밀번호 조건을 모두 만족해야 합니다.';

    if (!form.passwordConfirm) next.passwordConfirm = '비밀번호를 한 번 더 입력해 주세요.';
    else if (form.password !== form.passwordConfirm)
      next.passwordConfirm = '비밀번호가 일치하지 않습니다.';

    if (!form.agree) next.agree = '이용약관 및 개인정보 처리방침에 동의해 주세요.';

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setPending('email');
    try {
      finish(
        await signupWithEmail({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        }),
      );
    } catch (err) {
      if (err.field) setErrors((prev) => ({ ...prev, [err.field]: err.message }));
      else setSubmitError(err.message || '회원가입에 실패했습니다.');
      setPending(null);
    }
  };

  const fieldProps = (key) => ({
    id: key,
    value: form[key],
    onChange: update(key),
    'aria-invalid': !!errors[key],
    'aria-describedby': errors[key] ? `${key}-error` : undefined,
    disabled: busy,
  });

  const fieldError = (name) =>
    errors[name] ? (
      <p id={`${name}-error`} className="field__error">
        {errors[name]}
      </p>
    ) : null;

  return (
    <AuthLayout>
      <h2>회원가입</h2>
      <p className="login__sub">팀의 기술 지식을 함께 쌓아 보세요.</p>

      <button
        type="button"
        className="btn btn--github login__full"
        onClick={handleGithub}
        disabled={busy}
      >
        <GitHubIcon width={20} height={20} />
        {pending === 'github' ? 'GitHub로 이동 중…' : 'GitHub로 가입하기'}
      </button>

      <div className="login__divider">
        <span>또는 이메일로 가입</span>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="name">이름</label>
          <input type="text" autoComplete="name" placeholder="홍길동" {...fieldProps('name')} />
          {fieldError('name')}
        </div>

        <div className="field">
          <label htmlFor="email">이메일</label>
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...fieldProps('email')}
          />
          {fieldError('email')}
        </div>

        <div className="field">
          <label htmlFor="password">비밀번호</label>
          <input
            type="password"
            autoComplete="new-password"
            placeholder="비밀번호"
            {...fieldProps('password')}
          />
          <ul className="pw-rules" aria-label="비밀번호 조건">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(form.password);
              return (
                <li key={r.id} className={ok ? 'is-ok' : undefined}>
                  <CheckIcon width={14} height={14} />
                  {r.label}
                </li>
              );
            })}
          </ul>
          {fieldError('password')}
        </div>

        <div className="field">
          <label htmlFor="passwordConfirm">비밀번호 확인</label>
          <input
            type="password"
            autoComplete="new-password"
            placeholder="비밀번호 확인"
            {...fieldProps('passwordConfirm')}
          />
          {fieldError('passwordConfirm')}
        </div>

        <div className="field">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={form.agree}
              onChange={update('agree')}
              aria-invalid={!!errors.agree}
              aria-describedby={errors.agree ? 'agree-error' : undefined}
              disabled={busy}
            />
            <span>
              <a href="#" onClick={(e) => e.preventDefault()}>
                이용약관
              </a>{' '}
              및{' '}
              <a href="#" onClick={(e) => e.preventDefault()}>
                개인정보 처리방침
              </a>
              에 동의합니다. (필수)
            </span>
          </label>
          {fieldError('agree')}
        </div>

        {submitError && (
          <p className="login__alert" role="alert">
            {submitError}
          </p>
        )}

        <button type="submit" className="btn btn--primary login__full" disabled={busy}>
          {pending === 'email' ? '가입 중…' : '가입하기'}
        </button>
      </form>

      <p className="login__signup">
        이미 계정이 있나요? <Link to="/login">로그인</Link>
      </p>
    </AuthLayout>
  );
}
