import { useMemo } from 'react';
import Avatar from '../../components/Avatar.jsx';

const ROLE = {
  admin: { label: '관리자', order: 0 },
  maintain: { label: '유지관리자', order: 1 },
  write: { label: '작성자', order: 2 },
};

/**
 * 레포 멤버 목록. 멤버별로 PR / Issue / 직접 작성한 글 수를 함께 보여준다.
 * - PR·Issue: GitHub 작성자 아이디(item.author)로 집계
 * - 작성한 글: 글에 저장된 GitHub 아이디(authorGithub)로 집계
 */
export default function RepoMembers({ members, items, me }) {
  const rows = useMemo(() => {
    if (!members || !items) return null;
    const stat = (login) => {
      const mine = (i) =>
        i.type === 'doc'
          ? (i.authorGithub ?? (i.authorKey === me.key ? me.github : null)) === login
          : i.author === login;
      const own = items.filter(mine);
      return {
        pr: own.filter((i) => i.type === 'pr').length,
        issue: own.filter((i) => i.type === 'issue').length,
        doc: own.filter((i) => i.type === 'doc').length,
      };
    };
    return members
      .map((m) => ({ ...m, ...stat(m.login), isMe: m.login === me.github }))
      .sort(
        (a, b) =>
          ROLE[a.role].order - ROLE[b.role].order ||
          b.pr + b.issue + b.doc - (a.pr + a.issue + a.doc) ||
          a.name.localeCompare(b.name),
      );
  }, [members, items, me]);

  if (!rows) return <p className="ws-muted">멤버를 불러오는 중…</p>;

  return (
    <div className="members">
      <p className="members__summary">
        GitHub 레포 참여자 <strong>{rows.length}명</strong>
      </p>
      <ul className="members__list">
        {rows.map((m) => (
          <li key={m.login} className="member">
            <Avatar name={m.name} seed={m.login} size={38} />
            <div className="member__who">
              <div className="member__name">
                <strong>{m.name}</strong>
                {m.isMe && <span className="member__me">나</span>}
              </div>
              <span className="member__login">@{m.login}</span>
            </div>
            <span className={`role role--${m.role}`}>{ROLE[m.role].label}</span>
            <dl className="member__stats">
              <div>
                <dt>PR</dt>
                <dd>{m.pr}</dd>
              </div>
              <div>
                <dt>Issue</dt>
                <dd>{m.issue}</dd>
              </div>
              <div>
                <dt>글</dt>
                <dd>{m.doc}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
