// 이름 첫 글자 + 아이디로 정해지는 색상의 원형 아바타
// (예제 아이디가 실제 GitHub 사용자와 겹칠 수 있어 GitHub 프로필 이미지는 쓰지 않음)
const HUES = [222, 262, 330, 12, 32, 152, 188, 290];

const hueOf = (seed) => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return HUES[h % HUES.length];
};

export default function Avatar({ name, seed = name, size = 32, ring = false, title }) {
  const hue = hueOf(seed ?? '');
  return (
    <span
      className={`avatar${ring ? ' avatar--ring' : ''}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `hsl(${hue} 65% 55%)`,
      }}
      title={title ?? name}
      aria-hidden={!title}
    >
      {(name ?? '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}
