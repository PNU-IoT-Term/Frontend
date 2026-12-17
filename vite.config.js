import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 배포에서는 같은 호스트의 /api를 OpenShift Route가 백엔드로 보냄. 로컬에서는 여기서 대신함
  server: {
    proxy: {
      // 먼저 맞는 경로가 우선이라 더 구체적인 log-api 경로를 위에 둠
      '/api/logs': 'http://localhost:8081',
      '/api/metrics': 'http://localhost:8081',
      '/api': 'http://localhost:8080',
    },
  },
});
