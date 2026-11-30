// 목업 데이터: 백엔드가 GitHub에서 가져와 정리한 레포 페이지와 PR/Issue 요약이라고 가정
// 실제 연동 시 src/api/repos.js에서 API 응답으로 교체

export const REPO_PAGES = [
  {
    id: 'team-alpha/shop-api',
    owner: 'team-alpha',
    name: 'shop-api',
    emoji: '🛒',
    description: '쇼핑몰 주문·결제 백엔드 API 서버',
    language: 'Java',
    env: ['Java 17', 'Spring Boot 3.2', 'MySQL 8.0', 'OpenShift 4.14'],
  },
  {
    id: 'team-alpha/shop-web',
    owner: 'team-alpha',
    name: 'shop-web',
    emoji: '🖥️',
    description: '쇼핑몰 사용자 웹 프론트엔드',
    language: 'TypeScript',
    env: ['React 18', 'Vite 5', 'Node 20', 'TanStack Query 5'],
  },
  {
    id: 'team-beta/infra',
    owner: 'team-beta',
    name: 'infra',
    emoji: '☁️',
    description: 'OpenShift 배포 매니페스트와 CI/CD 파이프라인',
    language: 'YAML',
    env: ['OpenShift 4.14', 'Helm 3', 'Tekton', 'GitHub Actions'],
  },
];

// type: 'pr' | 'issue'
// state: 'open' | 'merged' (PR) | 'closed'
export const REPO_ITEMS = {
  'team-alpha/shop-api': [
    {
      type: 'pr',
      number: 128,
      title: 'OpenShift Route 환경에서 CORS Preflight 403 해결',
      state: 'merged',
      author: 'kim-dev',
      updatedAt: '2026-11-24',
      labels: ['bug', 'security'],
      env: ['Spring Boot 3.2', 'OpenShift 4.14'],
      summary: {
        problem: '프론트엔드에서 보내는 OPTIONS 요청이 403으로 차단되어 모든 API 호출이 실패함',
        cause: 'Spring Security 필터가 CORS 설정보다 먼저 실행되어 Preflight 요청을 인증 실패로 처리',
        solution: 'SecurityFilterChain에 cors() 적용, CorsConfigurationSource 빈에서 허용 Origin을 명시',
      },
      verified: 2,
      related: [97],
    },
    {
      type: 'issue',
      number: 97,
      title: '배포 환경에서만 모든 API 요청이 CORS 에러로 실패',
      state: 'closed',
      author: 'lee-front',
      updatedAt: '2026-11-20',
      labels: ['bug'],
      env: ['Spring Boot 3.2', 'OpenShift 4.14'],
      summary: {
        problem: '로컬에서는 정상인데 OpenShift 배포 후 브라우저에서 CORS 에러 발생',
        cause: 'Route 도메인이 허용 Origin 목록에 없고, Security 설정 순서 문제',
        solution: 'PR #128에서 해결',
      },
      verified: 0,
      related: [128],
    },
    {
      type: 'pr',
      number: 141,
      title: 'JPA N+1 문제로 주문 목록 조회 지연 개선',
      state: 'merged',
      author: 'park-be',
      updatedAt: '2026-11-27',
      labels: ['performance'],
      env: ['Spring Boot 3.2', 'MySQL 8.0'],
      summary: {
        problem: '주문 목록 API 응답 시간이 3초 이상으로 증가',
        cause: '주문-주문상품 연관관계 지연 로딩으로 주문 수만큼 추가 쿼리 발생',
        solution: '@EntityGraph로 fetch join 적용, 페이지네이션은 batch size 설정으로 처리',
      },
      verified: 3,
      related: [],
    },
    {
      type: 'issue',
      number: 150,
      title: '결제 승인 웹훅이 간헐적으로 두 번 처리됨',
      state: 'open',
      author: 'kim-dev',
      updatedAt: '2026-11-29',
      labels: ['bug', 'help wanted'],
      env: ['Spring Boot 3.2', 'MySQL 8.0'],
      summary: {
        problem: '같은 결제 건에 대해 승인 처리가 중복 실행되어 포인트가 두 번 적립됨',
        cause: '조사 중 — PG사 웹훅 재전송과 트랜잭션 커밋 타이밍 문제로 추정',
        solution: '',
      },
      verified: 0,
      related: [],
    },
  ],
  'team-alpha/shop-web': [
    {
      type: 'pr',
      number: 63,
      title: '새로고침 시 404 나는 문제 — SPA fallback 설정',
      state: 'merged',
      author: 'lee-front',
      updatedAt: '2026-11-18',
      labels: ['bug', 'deploy'],
      env: ['React 18', 'Vite 5', 'OpenShift 4.14'],
      summary: {
        problem: '배포된 사이트에서 /products/1 같은 경로를 새로고침하면 404',
        cause: 'Nginx가 클라이언트 라우팅 경로를 실제 파일로 찾음',
        solution: 'nginx.conf에 try_files $uri /index.html 추가',
      },
      verified: 4,
      related: [58],
    },
    {
      type: 'issue',
      number: 58,
      title: '배포 후 상세 페이지 새로고침하면 404',
      state: 'closed',
      author: 'choi-qa',
      updatedAt: '2026-11-15',
      labels: ['bug'],
      env: ['React 18', 'OpenShift 4.14'],
      summary: {
        problem: '상세 페이지에서 새로고침 시 Not Found 페이지 노출',
        cause: '서버 라우팅 설정 누락',
        solution: 'PR #63에서 해결',
      },
      verified: 0,
      related: [63],
    },
    {
      type: 'pr',
      number: 71,
      title: 'TanStack Query 캐시로 장바구니 수량이 갱신되지 않는 문제',
      state: 'open',
      author: 'jung-ui',
      updatedAt: '2026-11-28',
      labels: ['bug'],
      env: ['React 18', 'TanStack Query 5'],
      summary: {
        problem: '수량 변경 후 헤더의 장바구니 개수가 이전 값으로 표시됨',
        cause: 'mutation 성공 후 cart 쿼리 키를 invalidate하지 않음',
        solution: 'onSuccess에서 queryClient.invalidateQueries({ queryKey: ["cart"] }) 호출',
      },
      verified: 1,
      related: [],
    },
  ],
  'team-beta/infra': [
    {
      type: 'pr',
      number: 45,
      title: 'OpenShift에서 컨테이너가 root 권한 문제로 시작 실패',
      state: 'merged',
      author: 'yoon-ops',
      updatedAt: '2026-11-12',
      labels: ['deploy'],
      env: ['OpenShift 4.14', 'Docker'],
      summary: {
        problem: 'Docker에서는 정상인 이미지가 OpenShift에서 Permission denied로 CrashLoopBackOff',
        cause: 'OpenShift는 임의 UID로 컨테이너를 실행하는데 이미지가 root 소유 디렉터리에 쓰기 시도',
        solution: 'Dockerfile에서 chgrp -R 0 + chmod -R g=u 적용, 8080 등 비특권 포트 사용',
      },
      verified: 5,
      related: [],
    },
    {
      type: 'pr',
      number: 52,
      title: 'Tekton 파이프라인 이미지 빌드 캐시 적용',
      state: 'open',
      author: 'seo-devops',
      updatedAt: '2026-11-29',
      labels: ['ci'],
      env: ['OpenShift 4.14', 'Tekton'],
      summary: {
        problem: '매 빌드마다 의존성을 새로 받아 파이프라인이 15분 이상 소요',
        cause: '빌드 Pod가 매번 새 워크스페이스를 사용',
        solution: 'PVC 기반 캐시 워크스페이스를 추가해 의존성 캐시 재사용 (리뷰 중)',
      },
      verified: 0,
      related: [],
    },
  ],
};

// ── 목업 GitHub API ─────────────────────────────────────────────
// GitHub 로그인별로 소속된 레포 (실제 연동 시 GET /user/repos 로 대체)
// 플랫폼에 페이지가 있는 레포와 아직 없는 레포가 섞여 있음
export const GITHUB_USER_REPOS = {
  'test-dev': [
    'team-alpha/shop-api',
    'team-alpha/shop-web',
    'team-beta/infra',
    'team-alpha/shop-admin',
    'test-dev/algorithm-study',
  ],
};

// GitHub 레포 기본 정보 (실제 연동 시 GitHub API 응답)
export const GITHUB_REPOS = {
  'team-alpha/shop-api': { description: '쇼핑몰 주문·결제 백엔드 API 서버', language: 'Java', private: true },
  'team-alpha/shop-web': { description: '쇼핑몰 사용자 웹 프론트엔드', language: 'TypeScript', private: true },
  'team-beta/infra': { description: 'OpenShift 배포 매니페스트와 CI/CD 파이프라인', language: 'YAML', private: true },
  'team-alpha/shop-admin': { description: '쇼핑몰 관리자 대시보드', language: 'TypeScript', private: true },
  'test-dev/algorithm-study': { description: '알고리즘 스터디 풀이 모음', language: 'Python', private: false },
};

// 처음 로그인했을 때 워크스페이스에 들어 있는 레포 (키: 계정 아이디)
// 테스트 계정은 infra 페이지가 이미 있지만 워크스페이스에는 아직 추가하지 않은 상태로 시작
export const WORKSPACE_SEED = {
  test: ['team-alpha/shop-api', 'team-alpha/shop-web'],
};

// GitHub 레포 참여자 (실제 연동 시 GitHub API의 collaborators로 대체)
// 페이지가 아직 없는 레포의 참여자도 포함 (페이지를 만들면 그대로 멤버가 됨)
// role: 'admin' | 'maintain' | 'write'
export const REPO_MEMBERS = {
  'team-alpha/shop-api': [
    { login: 'kim-dev', name: '김민준', role: 'admin' },
    { login: 'park-be', name: '박서연', role: 'maintain' },
    { login: 'lee-front', name: '이도윤', role: 'write' },
    { login: 'choi-qa', name: '최하은', role: 'write' },
    { login: 'jung-ui', name: '정지호', role: 'write' },
    { login: 'test-dev', name: '테스트 사용자', role: 'write' },
  ],
  'team-alpha/shop-web': [
    { login: 'lee-front', name: '이도윤', role: 'admin' },
    { login: 'jung-ui', name: '정지호', role: 'maintain' },
    { login: 'choi-qa', name: '최하은', role: 'write' },
    { login: 'test-dev', name: '테스트 사용자', role: 'write' },
  ],
  'team-beta/infra': [
    { login: 'yoon-ops', name: '윤수아', role: 'admin' },
    { login: 'seo-devops', name: '서예준', role: 'maintain' },
    { login: 'kim-dev', name: '김민준', role: 'write' },
    { login: 'han-iot', name: '한유진', role: 'write' },
    { login: 'test-dev', name: '테스트 사용자', role: 'maintain' },
  ],
  'team-alpha/shop-admin': [
    { login: 'jung-ui', name: '정지호', role: 'admin' },
    { login: 'lee-front', name: '이도윤', role: 'write' },
    { login: 'test-dev', name: '테스트 사용자', role: 'write' },
  ],
  'test-dev/algorithm-study': [{ login: 'test-dev', name: '테스트 사용자', role: 'admin' }],
};
