import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { SERVICE_NAME } from '../config.js';
import {
  NoteIcon,
  SearchIcon,
  GitHubIcon,
  TeamIcon,
  CloudIcon,
  CheckIcon,
  ShieldIcon,
  ArrowRightIcon,
} from '../components/Icons.jsx';
import './MainPage.css';

const PROBLEMS = [
  {
    title: '흩어진 기록',
    desc: '문제 해결 과정이 GitHub Issue, PR, 개인 블로그, 문서 도구에 나뉘어 남아 다른 프로젝트에서 찾기 어렵습니다.',
  },
  {
    title: '맞지 않는 환경',
    desc: '찾아낸 해결 방법이 지금 쓰는 언어·프레임워크·인프라 버전에서도 통하는지 직접 다시 확인해야 합니다.',
  },
  {
    title: '검증되지 않은 지식',
    desc: '개인 경험 위주의 기록은 팀이 함께 검토하고 승인한 이력이 없어 신뢰하고 재사용하기 어렵습니다.',
  },
];

const FEATURES = [
  {
    icon: NoteIcon,
    title: '문제 · 해결 사례 기록',
    desc: '증상, 원인, 해결 과정, 결과를 정해진 구조로 기록해 누가 작성해도 같은 형태로 쌓입니다.',
  },
  {
    icon: SearchIcon,
    title: '개발 환경 기반 검색',
    desc: '언어, 프레임워크, 라이브러리 버전, OS, 인프라 등 발생 환경으로 지금 내 상황과 맞는 사례를 찾습니다.',
  },
  {
    icon: GitHubIcon,
    title: 'GitHub 연동',
    desc: '관련 Issue와 Pull Request를 연결해 실제 코드 변경과 해결 기록을 함께 추적합니다.',
  },
  {
    icon: TeamIcon,
    title: '팀 단위 지식 관리',
    desc: '팀원 검토와 승인, 권한 관리를 통해 검증된 해결 사례만 팀의 기술 자산으로 남깁니다.',
  },
  {
    icon: CloudIcon,
    title: 'OpenShift 기반 운영',
    desc: '컨테이너 기반 OpenShift 환경에서 안정적으로 배포·운영되어 팀 규모에 맞게 확장됩니다.',
  },
];

const STEPS = [
  { title: '기록', desc: '문제 발생 환경과 해결 과정을 구조화해 작성' },
  { title: '검토 · 검증', desc: '팀원이 해결 방법을 검토하고 다른 환경에서의 유효성 확인' },
  { title: '검색', desc: '현재 개발 환경 조건으로 검증된 사례 탐색' },
  { title: '재사용', desc: '다른 프로젝트에 적용하고 결과를 다시 기록' },
];

const COMPETITORS = [
  {
    name: 'Notion',
    plus: '팀 문서 협업과 지식 관리',
    minus: '발생 환경·해결·검증 이력을 일관되게 관리하려면 별도 구성 필요',
  },
  {
    name: 'Obsidian',
    plus: '강력한 Markdown 기반 개인 지식 관리',
    minus: '팀 차원의 검토·승인·권한 관리에는 추가 협업 체계 필요',
  },
  {
    name: 'Velog',
    plus: '개인 학습 및 개발 경험 게시',
    minus: '프로젝트 간 해결 사례의 공동 검증과 재사용에 한계',
  },
  {
    name: 'Tistory',
    plus: '기술 문서 게시와 블로그 운영',
    minus: '개발 환경별 해결 사례 검색·검증 워크플로에 특화되지 않음',
  },
  {
    name: 'GitHub',
    plus: '기술적 문제와 해결 과정을 체계적으로 관리',
    minus: '프로젝트 간 재사용 가능한 지식으로 정리하려면 별도 관리 필요',
  },
];

const STRENGTHS = [
  '프로젝트 간 기술 지식 재사용',
  '개발 환경에 특화된 검색',
  '해결 방법의 신뢰성 확보',
  '기존 개발 도구와의 상호보완',
  '팀 단위 기술 자산 축적',
];

function HeroPreview() {
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview__search">
        <SearchIcon width={18} height={18} />
        <span>CORS 에러 preflight</span>
        <span className="chip chip--env">Spring Boot 3.2</span>
        <span className="chip chip--env">React 18</span>
      </div>

      <article className="preview__card">
        <div className="preview__head">
          <span className="badge badge--verified">
            <ShieldIcon width={14} height={14} /> 팀 검증 완료
          </span>
          <span className="preview__team">Team Alpha · 3개 프로젝트에서 재사용</span>
        </div>
        <h3>OpenShift Route 환경에서 Preflight 요청이 403으로 차단되는 문제</h3>
        <div className="preview__tags">
          <span className="chip">Java 17</span>
          <span className="chip">Spring Boot 3.2</span>
          <span className="chip">OpenShift 4.14</span>
        </div>
        <dl className="preview__body">
          <div>
            <dt>원인</dt>
            <dd>Security 필터가 CORS 설정보다 먼저 OPTIONS 요청을 거부</dd>
          </div>
          <div>
            <dt>해결</dt>
            <dd>SecurityFilterChain에 cors() 적용 후 허용 Origin 명시</dd>
          </div>
        </dl>
        <div className="preview__foot">
          <span>
            <GitHubIcon width={14} height={14} /> PR #128 · Issue #97
          </span>
          <span className="preview__check">
            <CheckIcon width={14} height={14} /> 검증 2건
          </span>
        </div>
      </article>
    </div>
  );
}

export default function MainPage() {
  const { isLoggedIn } = useAuth();

  return (
    <>
      {/* Hero */}
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__text">
            <span className="eyebrow">팀 프로젝트를 위한 기술 문서 관리 플랫폼</span>
            <h1>
              한 번 해결한 문제,
              <br />
              <em>다음 프로젝트</em>에서 다시 쓰세요
            </h1>
            <p className="hero__lead">
              {SERVICE_NAME}는 팀이 겪은 기술 문제와 해결 과정을 개발 환경과 함께 기록하고, 팀의
              검증을 거쳐 다른 프로젝트에서도 바로 찾아 재사용할 수 있게 해줍니다.
            </p>
            <div className="hero__cta">
              <Link to={isLoggedIn ? '/mypage' : '/login'} className="btn btn--primary">
                {isLoggedIn ? '내 워크스페이스로' : '시작하기'}
                <ArrowRightIcon width={18} height={18} />
              </Link>
              <a href="#features" className="btn btn--ghost">
                기능 살펴보기
              </a>
            </div>
          </div>
          <HeroPreview />
        </div>
      </section>

      {/* Problem */}
      <section id="problem" className="section section--subtle">
        <div className="container">
          <header className="section__head">
            <span className="eyebrow">왜 필요한가요?</span>
            <h2>해결 경험은 쌓이는데, 다시 쓰기는 어렵습니다</h2>
            <p>
              기술 문제의 해결 기록은 대부분 개별 프로젝트의 개발 이력이나 개인의 학습 경험으로만
              남습니다. 유사한 문제가 다시 생기면 기존 사례를 찾고 검증하는 데 또 시간이 듭니다.
            </p>
          </header>
          <div className="grid grid--3">
            {PROBLEMS.map((p, i) => (
              <div key={p.title} className="card problem">
                <span className="problem__num">0{i + 1}</span>
                <h3>{p.title}</h3>
                <p>{p.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="section">
        <div className="container">
          <header className="section__head">
            <span className="eyebrow">핵심 기능</span>
            <h2>검색하고, 검증하고, 재사용하는 팀의 기술 지식</h2>
          </header>
          <div className="grid grid--features">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card feature">
                <span className="feature__icon">
                  <Icon width={22} height={22} />
                </span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="section section--subtle">
        <div className="container">
          <header className="section__head">
            <span className="eyebrow">작동 방식</span>
            <h2>기록에서 재사용까지, 하나의 흐름으로</h2>
          </header>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step__num">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Compare */}
      <section id="compare" className="section">
        <div className="container">
          <header className="section__head">
            <span className="eyebrow">기존 도구와 비교</span>
            <h2>기존 도구를 대체하지 않고, 빈 곳을 채웁니다</h2>
            <p>
              GitHub와 문서 도구는 그대로 쓰면서, 그 사이에 흩어진 해결 경험을 팀의 재사용 가능한
              지식으로 정리합니다.
            </p>
          </header>

          <div className="compare">
            <table className="compare__table">
              <thead>
                <tr>
                  <th scope="col">서비스</th>
                  <th scope="col">강점</th>
                  <th scope="col">한계</th>
                </tr>
              </thead>
              <tbody>
                {COMPETITORS.map((c) => (
                  <tr key={c.name}>
                    <th scope="row">{c.name}</th>
                    <td>
                      <span className="sign sign--plus">+</span>
                      {c.plus}
                    </td>
                    <td>
                      <span className="sign sign--minus">−</span>
                      {c.minus}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <aside className="card strengths">
              <h3>{SERVICE_NAME}가 가질 수 있는 강점</h3>
              <ul>
                {STRENGTHS.map((s) => (
                  <li key={s}>
                    <CheckIcon width={18} height={18} />
                    {s}
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container">
          <div className="cta">
            <h2>팀의 해결 경험을 기술 자산으로 남기세요</h2>
            <p>GitHub 계정으로 시작하고, 첫 해결 사례를 기록해 보세요.</p>
            <Link to={isLoggedIn ? '/mypage' : '/login'} className="btn btn--light">
              {isLoggedIn ? '내 워크스페이스로' : '무료로 시작하기'}
              <ArrowRightIcon width={18} height={18} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
