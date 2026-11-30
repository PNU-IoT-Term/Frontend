import { ShieldIcon, SearchIcon, TeamIcon } from './Icons.jsx';
import { SERVICE_NAME } from '../config.js';
import '../pages/AuthPages.css';

const POINTS = [
  { icon: SearchIcon, text: '내 개발 환경과 맞는 해결 사례 검색' },
  { icon: ShieldIcon, text: '팀이 검증한 신뢰할 수 있는 해결 방법' },
  { icon: TeamIcon, text: '프로젝트를 넘어 쌓이는 팀 기술 자산' },
];

// 로그인 · 회원가입 공통 레이아웃: 왼쪽 소개 + 오른쪽 카드
export default function AuthLayout({ children }) {
  return (
    <section className="login">
      <div className="container login__inner">
        <aside className="login__intro">
          <span className="eyebrow">{SERVICE_NAME}</span>
          <h1>
            팀의 해결 경험을
            <br />
            다시 꺼내 쓸 시간
          </h1>
          <ul className="login__points">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text}>
                <span>
                  <Icon width={18} height={18} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </aside>

        <div className="login__card">{children}</div>
      </div>
    </section>
  );
}
