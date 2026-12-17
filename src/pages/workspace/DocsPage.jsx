import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { listDocs, listTags, deleteDoc } from '../../api/docs.js';
import { NoteIcon, PlusIcon } from '../../components/Icons.jsx';
import { ItemRow } from './RepoPage.jsx';

// 해결 기록을 PR/Issue와 같은 목록 형태로 맞춤 (ItemRow 재사용)
const docToItem = (doc) => ({
  ...doc,
  key: `doc-${doc.id}`,
  type: 'doc',
  env: doc.tags ?? [],
  labels: [],
  // 서버 시간(UTC)을 로컬 날짜 YYYY-MM-DD로. 그냥 자르면 한국 오전 9시 전 글이 전날로 보임
  updatedAt: new Date(doc.updatedAt).toLocaleDateString('sv-SE'),
});

/**
 * 해결 기록 목록. 기록은 레포에 속하지 않고 단체 전체가 함께 본다.
 * 태그 체크박스로 같은 환경의 기록만 조회 (선택한 태그를 모두 가진 글, AND).
 * 선택 상태는 URL ?tags=a,b 에 두어 링크로 공유할 수 있음.
 */
export default function DocsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tagsParam = searchParams.get('tags') ?? '';
  const selected = useMemo(() => tagsParam.split(',').filter(Boolean), [tagsParam]);
  const { logoutIfExpired } = useAuth();
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [allTags, setAllTags] = useState([]);

  // 선택이 빠르게 바뀌어도 마지막 선택의 결과만 반영
  useEffect(() => {
    let alive = true;
    setError('');
    listDocs(selected)
      .then((data) => alive && setDocs(data))
      .catch((err) => {
        if (!alive) return;
        setError(err.message || '해결 기록을 불러오지 못했어요.');
        logoutIfExpired(err);
      });
    return () => {
      alive = false;
    };
  }, [selected, logoutIfExpired]);

  useEffect(() => {
    let alive = true;
    listTags()
      .then((data) => alive && setAllTags(data))
      .catch(() => {}); // 태그 필터만 안 보이고 목록은 그대로 볼 수 있음
    return () => {
      alive = false;
    };
  }, []);

  // 선택된 태그는 어떤 글에도 없더라도(링크로 들어온 경우 등) 체크를 풀 수 있게 함께 표시
  const options = useMemo(() => [...new Set([...allTags, ...selected])].sort(), [allTags, selected]);

  const setSelected = (tags) =>
    setSearchParams(tags.length ? { tags: tags.join(',') } : {}, { replace: true });
  const toggle = (tag) =>
    setSelected(selected.includes(tag) ? selected.filter((t) => t !== tag) : [...selected, tag].sort());

  const handleDelete = async (item) => {
    if (!window.confirm(`'${item.title}' 글을 삭제할까요?`)) return;
    try {
      await deleteDoc(item.id);
      const [nextDocs, nextTags] = await Promise.all([listDocs(selected), listTags()]);
      setDocs(nextDocs);
      setAllTags(nextTags);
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

      {options.length > 0 && (
        <div className="tag-filter" role="group" aria-label="개발 환경 태그 (선택한 태그를 모두 가진 기록)">
          <span className="tag-filter__label">개발 환경</span>
          {options.map((t) => (
            <label key={t} className="tag-filter__opt">
              <input type="checkbox" checked={selected.includes(t)} onChange={() => toggle(t)} />
              {t}
            </label>
          ))}
          {selected.length > 0 && (
            <button type="button" className="tag-filter__clear" onClick={() => setSelected([])}>
              선택 해제
            </button>
          )}
        </div>
      )}

      {error ? (
        <p className="login__alert" role="alert">
          {error}
        </p>
      ) : !docs ? (
        <p className="ws-muted">불러오는 중…</p>
      ) : docs.length === 0 && selected.length > 0 ? (
        <p className="ws-muted">선택한 환경을 모두 가진 기록이 없어요.</p>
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
            .map(docToItem) // 백엔드가 최근 수정순으로 정렬해서 줌
            .map((item) => (
              <ItemRow
                key={item.key}
                item={item}
                onDelete={handleDelete}
              />
            ))}
        </ul>
      )}
    </div>
  );
}
