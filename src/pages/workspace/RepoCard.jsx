import { Link } from 'react-router-dom';
import { repoPath } from './WorkspaceLayout.jsx';

// 워크스페이스 홈에서 쓰는 레포 페이지 카드
export default function RepoCard({ repo }) {
  return (
    <Link to={repoPath(repo.id)} className="repo-card">
      <div className="repo-card__link">
        <span className="repo-card__emoji">{repo.emoji}</span>
        <div className="repo-card__title">
          <span className="repo-card__owner">{repo.owner} /</span>
          <strong>{repo.name}</strong>
        </div>
        <p className="repo-card__desc">{repo.description}</p>
        <div className="repo-card__env">
          {repo.env.slice(0, 3).map((e) => (
            <span key={e} className="chip">
              {e}
            </span>
          ))}
          {repo.env.length > 3 && <span className="chip">+{repo.env.length - 3}</span>}
        </div>
      </div>
    </Link>
  );
}
