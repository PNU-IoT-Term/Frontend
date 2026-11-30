import { SERVICE_NAME } from '../config.js';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <strong>{SERVICE_NAME}</strong>
        <span>팀 프로젝트를 위한 기술 문서 관리 플랫폼</span>
        <span className="footer__copy">© {new Date().getFullYear()} {SERVICE_NAME}</span>
      </div>
    </footer>
  );
}
