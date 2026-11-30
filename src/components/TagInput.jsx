import { useState } from 'react';

/**
 * 직접 입력해 Enter로 추가하는 태그 입력.
 * - parse(text): 입력값을 태그 값으로 바꿈. 잘못된 입력이면 { error } 반환
 * - format(value): 칩에 표시할 텍스트
 * Backspace로 마지막 태그 삭제, 중복은 무시.
 */
export default function TagInput({
  values,
  onChange,
  placeholder = '입력 후 Enter',
  parse = (t) => t,
  format = (v) => v,
  chipClassName = 'chip',
  label,
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const add = () => {
    const raw = text.trim();
    if (!raw) return;
    const parsed = parse(raw);
    if (parsed && typeof parsed === 'object' && 'error' in parsed) {
      setError(parsed.error);
      return;
    }
    const key = (v) => String(v).toLowerCase();
    if (!values.some((v) => key(v) === key(parsed))) onChange([...values, parsed]);
    setText('');
    setError('');
  };

  const remove = (v) => onChange(values.filter((x) => x !== v));

  return (
    <>
      <div className="tag-input">
        {values.map((v) => (
          <span key={String(v)} className={`${chipClassName} chip--removable`}>
            {format(v)}
            <button type="button" onClick={() => remove(v)} aria-label={`${format(v)} 제거`}>
              ×
            </button>
          </span>
        ))}
        <input
          className="tag-input__field"
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            // 한글 조합 중 Enter는 무시
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            } else if (e.key === 'Backspace' && !text && values.length) {
              remove(values[values.length - 1]);
            }
          }}
          onBlur={add}
          aria-label={label}
          aria-invalid={!!error}
        />
      </div>
      {error && <p className="field__error tag-input__error">{error}</p>}
    </>
  );
}
