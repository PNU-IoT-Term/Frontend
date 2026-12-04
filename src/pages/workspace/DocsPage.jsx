import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { listDocs, deleteDoc } from '../../api/docs.js';
import { accountKey } from '../../api/auth.js';
import { NoteIcon, PlusIcon } from '../../components/Icons.jsx';
import { ItemRow } from './RepoPage.jsx';

// 해결 기록을 PR/Issue와 같은 목록 형태로 맞춤 (ItemRow 재사용)
const docToItem = (doc) => ({
  ...doc,
  key: `doc-${doc.id}`,
  type: 'doc',
  env: doc.tags ?? [],
  labels: [],
  verified: 0,
});

/** 해결 기록 목록. 기록은 레포에 속하지 않고 단체 전체가 함께 본다. */
export default function DocsPage() {
  const { user } = useOutletContext();
  const [docs, setDocs] = useState(null);

  useEffect(() => {
    let alive = true;
    listDocs().then((data) => alive && setDocs(data));
    return () => {
      alive = false;
    };
  }, []);

  const handleDelete = async (item) => {
    if (!window.confirm(`'${item.title}' 글을 삭제할까요?`)) return;
    try {
      await deleteDoc(user, item.id);
      setDocs(await listDocs());
    } catch (err) {
      window.alert(err.message || '삭제하지 못했어요.');
    }
  };

  return (
    <div className="ws-page">
      <header className="ws-page__head">
        <div className="repo-head__title">
          <h1>해결 기록</h1>
          <Link to="/mypage/docs/new" className="btn btn--primary btn--sm">
            <PlusIcon width={16} height={16} /> 새 글 쓰기
          </Link>
        </div>
        <p>여러 프로젝트에서 겪은 오류와 해결 과정을 한곳에 모아 봐요.</p>
      </header>

      {!docs ? (
        <p className="ws-muted">불러오는 중…</p>
      ) : docs.length === 0 ? (
        <div className="ws-empty">
          <NoteIcon width={28} height={28} />
          <h3>아직 작성한 글이 없어요</h3>
          <p>겪은 문제와 해결 과정을 기록해 두면 같은 환경의 팀원이 찾아볼 수 있어요.</p>
          <Link to="/mypage/docs/new" className="btn btn--primary btn--sm">
            새 글 쓰기
          </Link>
        </div>
      ) : (
        <ul className="item-list">
          {docs
            .map(docToItem)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map((item) => (
              <ItemRow
                key={item.key}
                item={item}
                mine={item.authorKey === accountKey(user)}
                onDelete={handleDelete}
              />
            ))}
        </ul>
      )}
    </div>
  );
}
