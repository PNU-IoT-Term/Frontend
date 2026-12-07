import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 배포에서는 같은 호스트의 /api를 OpenShift Route가 백엔드로 보냄. 로컬에서는 여기서 대신함
  server: { proxy: { '/api': 'http://localhost:8080' } },
});
