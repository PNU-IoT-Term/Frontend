import { Link } from 'react-router-dom';
import { PullRequestIcon, IssueIcon, TeamIcon } from '../../components/Icons.jsx';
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

      <footer className="repo-card__foot">
        <span title="정리된 Pull Request">
          <PullRequestIcon width={15} height={15} /> {repo.prCount}
        </span>
        <span title="정리된 Issue">
          <IssueIcon width={15} height={15} /> {repo.issueCount}
        </span>
        <span title="참여자">
          <TeamIcon width={15} height={15} /> {repo.members}
        </span>
      </footer>
    </Link>
  );
}
