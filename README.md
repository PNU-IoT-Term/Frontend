# Frontend

DevLedger React 프론트엔드 (Vite + React 18 + React Router).

## 로컬 개발

```bash
npm install
npm run dev -- --host 127.0.0.1   # http://127.0.0.1:5173
```

- `/api` 요청은 vite가 `http://localhost:8080`(데이터 백엔드)으로, `/api/logs`와 `/api/metrics`는 `http://localhost:8081`(log-api)로 프록시한다.
- 관리자 로그·지표 화면은 `npm run dev`에서는 목업 데이터를 쓴다. 실제 log-api를 쓰려면 `VITE_USE_MOCK_LOGS=false VITE_USE_MOCK_METRICS=false npm run dev`. 배포 이미지는 실제 log-api를 쓴다.
- 로그인은 GitHub 계정이나 이메일 계정으로 한다. 이메일 계정은 로그인한 뒤 설정 화면에서 GitHub를 연동한다. GitHub 로그인은 백엔드에 `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`이 있어야 동작한다. 이메일 계정은 회원가입으로 만들고, 관리자는 백엔드를 `ADMIN_EMAIL`, `ADMIN_PASSWORD`와 함께 실행하면 만들어진다.
- 로그인 쿠키는 `Secure`라서 로컬 http에서는 Chrome이나 Firefox를 쓴다 (Safari는 저장하지 않음).

## 컨테이너 이미지

`Dockerfile`은 2단계 빌드다.
1. `ubi9/nodejs-22`에서 `npm ci && npm run build`
2. `ubi9/nginx-124`가 `dist/`를 8080 포트로 서빙 (`nginx/nginx.conf`)

nginx 설정 요점
- 쓰기 경로(pid, 임시 파일)는 모두 `/tmp` → `readOnlyRootFilesystem: true`에서 `/tmp` emptyDir 하나만 있으면 동작
- 임의 UID + GID 0 (OpenShift `restricted-v2`)으로 실행 가능
- 클라이언트 라우팅: 없는 경로는 `index.html` (새로고침해도 `/mypage`, `/admin/logs` 유지)
- `/assets/*`는 1년 캐시, `index.html`은 `no-cache`
- `/healthz`: 프로브용 200
- `/api/*`는 OpenShift Route가 백엔드로 보내므로 여기서는 JSON 404
- 접근 로그는 stdout(combined 형식), 에러 로그는 stderr → OpenShift 로깅이 수집

```bash
docker build -t devledger-frontend .
# OpenShift와 비슷한 제약으로 실행해 보기
docker run --rm -p 8080:8080 --read-only --tmpfs /tmp --user 1000660000:0 --cap-drop ALL devledger-frontend
```

로그·지표 화면을 목업 데이터로 빌드하려면 `--build-arg VITE_USE_MOCK_LOGS=true --build-arg VITE_USE_MOCK_METRICS=true`.

## 배포

배포 매니페스트는 [deployManifest](https://github.com/PNU-IoT-Term/deployManifest) 레포(Argo CD)에서 관리한다.
이미지는 백엔드와 같이 내부 레지스트리 `image-registry.openshift-image-registry.svc:5000/team5/frontend:<git-sha>`로 올리고,
`apps/frontend/deployment.yaml`의 이미지 태그를 바꾼다.
