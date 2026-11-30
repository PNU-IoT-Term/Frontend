export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 비밀번호 규칙: 회원가입 화면의 체크리스트와 검증에 함께 사용
export const PASSWORD_RULES = [
  { id: 'length', label: '8자 이상', test: (v) => v.length >= 8 },
  { id: 'letter', label: '영문 포함', test: (v) => /[A-Za-z]/.test(v) },
  { id: 'number', label: '숫자 포함', test: (v) => /\d/.test(v) },
];

export const isValidPassword = (v) => PASSWORD_RULES.every((r) => r.test(v));
