import { Link, useOutletContext } from 'react-router-dom';
import { GitHubIcon } from '../../components/Icons.jsx';
import RepoCard from './RepoCard.jsx';

export default function WorkspaceHome() {
  const { user, repos, loading } = useOutletContext();

  const prTotal = repos.reduce((n, r) => n + r.prCount, 0);
  const issueTotal = repos.reduce((n, r) => n + r.issueCount, 0);

  return (
    <div className="ws-page">
      <header className="ws-page__head">
        <span className="ws-page__emoji">👋</span>
        <h1>{user.name}님의 워크스페이스</h1>
        <p>GitHub에서 참여 중인 레포마다 PR과 Issue가 정리된 페이지가 만들어져요.</p>
      </header>

      <div className="ws-stats">
        <div>
          <strong>{repos.length}</strong>
          <span>내 레포 페이지</span>
        </div>
        <div>
          <strong>{prTotal}</strong>
          <span>정리된 PR</span>
        </div>
        <div>
          <strong>{issueTotal}</strong>
          <span>정리된 Issue</span>
        </div>
      </div>

      <section>
        <h2 className="ws-h2">내 레포 페이지</h2>
        {loading ? (
          <p className="ws-muted">불러오는 중…</p>
        ) : !user.github ? (
          <div className="ws-empty">
            <GitHubIcon width={28} height={28} />
            <h3>GitHub 계정을 연동해 주세요</h3>
            <p>연동한 GitHub 계정에서 참여 중인 레포마다 페이지가 자동으로 만들어져요.</p>
            <Link to="/mypage/settings" className="btn btn--primary btn--sm">
              설정에서 연동하기
            </Link>
          </div>
        ) : repos.length === 0 ? (
          <div className="ws-empty">
            <GitHubIcon width={28} height={28} />
            <h3>GitHub에서 참여 중인 레포가 없어요</h3>
            <p>GitHub 레포에 참여하면 해당 레포의 페이지가 여기에 자동으로 추가돼요.</p>
          </div>
        ) : (
          <div className="repo-grid">
            {repos.map((r) => (
              <RepoCard key={r.id} repo={r} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
