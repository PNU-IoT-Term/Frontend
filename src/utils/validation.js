export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 비밀번호 규칙: 회원가입 화면의 체크리스트와 검증에 함께 사용
export const PASSWORD_RULES = [
  { id: 'length', label: '8자 이상', test: (v) => v.length >= 8 },
  { id: 'letter', label: '영문 포함', test: (v) => /[A-Za-z]/.test(v) },
  { id: 'number', label: '숫자 포함', test: (v) => /\d/.test(v) },
];

export const isValidPassword = (v) => PASSWORD_RULES.every((r) => r.test(v));

// 태그 규칙: 백엔드 domain.ParseTag와 동일 (소문자 영문·숫자·하이픈·점, 하이픈으로 시작/끝 불가, 63자 이하)
// 공백은 하이픈으로 바꿈: 'Spring Boot 3.2' → 'spring-boot-3.2'. 규칙에 안 맞으면 null
export const toTag = (text) => {
  const tag = text.trim().toLowerCase().replace(/\s+/g, '-');
  return /^[a-z0-9.]([a-z0-9.-]{0,61}[a-z0-9.])?$/.test(tag) ? tag : null;
};
