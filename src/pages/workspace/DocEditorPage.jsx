import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { getDoc, createDoc, updateDoc } from '../../api/docs.js';
import { accountKey } from '../../api/auth.js';
import TagInput from '../../components/TagInput.jsx';
import { repoPath } from './WorkspaceLayout.jsx';

const EMPTY = {
  title: '',
  state: 'open',
  env: [],
  related: [],
  summary: { problem: '', cause: '', solution: '' },
  body: '',
};

const SECTIONS = [
  { key: 'problem', label: '문제', placeholder: '어떤 문제가 발생했나요? 증상과 재현 방법을 적어 주세요.', required: true },
  { key: 'cause', label: '원인', placeholder: '원인이 무엇이었나요? 아직 모르면 비워 두세요.' },
  { key: 'solution', label: '해결', placeholder: '어떻게 해결했나요? 적용한 설정이나 코드 변경을 적어 주세요.' },
];

// 관련 PR/Issue 번호: '#128' 또는 '128' 형식만 허용
const parseIssueNumber = (text) => {
  const m = text.replace(/^#/, '').trim();
  return /^[1-9]\d{0,6}$/.test(m) ? Number(m) : { error: 'PR · Issue 번호를 숫자로 입력해 주세요. (예: #128)' };
};

// 입력 내용에 맞춰 높이가 늘어나는 textarea
function AutoTextarea(props) {
  const resize = (el) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  return <textarea rows={2} {...props} ref={resize} onInput={(e) => resize(e.currentTarget)} />;
}

/** 레포 페이지에 직접 글 작성 / 수정 (docId가 있으면 수정) */
export default function DocEditorPage() {
  const { owner, name, docId } = useParams();
  const repoId = `${owner}/${name}`;
  const navigate = useNavigate();
  const { user, repos, loading } = useOutletContext();
  const repo = repos.find((r) => r.id === repoId);
  const isEdit = !!docId;

  const [form, setForm] = useState(EMPTY);
  const [initial, setInitial] = useState(EMPTY);
  const [loadError, setLoadError] = useState('');
  const [ready, setReady] = useState(!isEdit);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  // 수정 시 기존 글 불러오기
  useEffect(() => {
    if (!repo || !isEdit) return;
    let alive = true;
    getDoc(repoId, docId).then((doc) => {
      if (!alive) return;
      if (!doc) setLoadError('글을 찾을 수 없어요.');
      else if (doc.authorKey !== accountKey(user)) setLoadError('작성자만 수정할 수 있어요.');
      else {
        const loaded = {
          title: doc.title,
          state: doc.state,
          env: doc.env,
          related: doc.related,
          summary: doc.summary,
          body: doc.body,
        };
        setForm(loaded);
        setInitial(loaded);
      }
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [repo, repoId, docId, isEdit, user]);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initial), [form, initial]);

  // 작성 중 새로고침/탭 닫기 경고
  useEffect(() => {
    if (!dirty || saving) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty, saving]);

  if (loading || !ready) return <div className="ws-page ws-muted">불러오는 중…</div>;

  if (!repo || loadError) {
    return (
      <div className="ws-page">
        <div className="ws-empty">
          <h3>{loadError || '볼 수 없는 레포 페이지예요'}</h3>
          <Link to={repo ? repoPath(repoId) : '/mypage'} className="btn btn--ghost btn--sm">
            돌아가기
          </Link>
        </div>
      </div>
    );
  }

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setSubmitError('');
  };
  const setSummary = (key, value) => {
    setForm((f) => ({ ...f, summary: { ...f.summary, [key]: value } }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = '제목을 입력해 주세요.';
    else if (form.title.trim().length > 100) next.title = '제목은 100자 이하로 입력해 주세요.';
    if (!form.summary.problem.trim()) next.problem = '어떤 문제였는지 입력해 주세요.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setSaving(true);
    setSubmitError('');
    try {
      if (isEdit) await updateDoc(repoId, user, docId, form);
      else await createDoc(repoId, user, form);
      navigate(repoPath(repoId), { state: { tab: 'doc' } });
    } catch (err) {
      setSubmitError(err.message || '저장하지 못했어요.');
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (dirty && !window.confirm('작성 중인 내용이 사라져요. 나갈까요?')) return;
    navigate(repoPath(repoId));
  };

  return (
    <div className="ws-page editor">
      <nav className="editor__crumbs">
        <Link to={repoPath(repoId)}>
          {repo.emoji} {repo.name}
        </Link>
        <span>/</span>
        <span>{isEdit ? '글 수정' : '새 글'}</span>
      </nav>

      <input
        className="editor__title"
        placeholder="제목 없음"
        value={form.title}
        onChange={(e) => {
          set({ title: e.target.value });
          if (errors.title) setErrors((x) => ({ ...x, title: undefined }));
        }}
        aria-label="제목"
        aria-invalid={!!errors.title}
        autoFocus={!isEdit}
        maxLength={120}
      />
      {errors.title && <p className="field__error">{errors.title}</p>}

      <dl className="props editor__props">
        <div>
          <dt>상태</dt>
          <dd>
            <div className="segmented" role="radiogroup" aria-label="상태">
              {[
                { id: 'open', label: '진행 중' },
                { id: 'resolved', label: '해결됨' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={form.state === s.id}
                  className="segmented__item"
                  onClick={() => set({ state: s.id })}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </dd>
        </div>

        <div>
          <dt>개발 환경</dt>
          <dd>
            <TagInput
              values={form.env}
              onChange={(env) => set({ env })}
              placeholder="예: Spring Boot 3.2 입력 후 Enter"
              chipClassName="chip chip--env"
              label="개발 환경"
            />
          </dd>
        </div>

        <div>
          <dt>관련 PR · Issue</dt>
          <dd>
            <TagInput
              values={form.related}
              onChange={(related) => set({ related: [...related].sort((a, b) => a - b) })}
              placeholder="예: #128 입력 후 Enter"
              parse={parseIssueNumber}
              format={(n) => `#${n}`}
              label="관련 PR · Issue 번호"
            />
          </dd>
        </div>
      </dl>

      <div className="editor__sections">
        {SECTIONS.map((s) => (
          <div key={s.key} className="editor__section">
            <label htmlFor={`doc-${s.key}`}>
              {s.label}
              {s.required && <span className="editor__req">*</span>}
            </label>
            <AutoTextarea
              id={`doc-${s.key}`}
              placeholder={s.placeholder}
              value={form.summary[s.key]}
              onChange={(e) => setSummary(s.key, e.target.value)}
              aria-invalid={!!errors[s.key]}
            />
            {errors[s.key] && <p className="field__error">{errors[s.key]}</p>}
          </div>
        ))}

        <div className="editor__section">
          <label htmlFor="doc-body">메모</label>
          <AutoTextarea
            id="doc-body"
            placeholder="참고 링크, 로그, 시도해 본 방법 등 자유롭게 적어 주세요."
            value={form.body}
            onChange={(e) => set({ body: e.target.value })}
          />
        </div>
      </div>

      {submitError && (
        <p className="login__alert" role="alert">
          {submitError}
        </p>
      )}

      <div className="editor__actions">
        <button type="button" className="btn btn--ghost btn--sm" onClick={handleCancel} disabled={saving}>
          취소
        </button>
        <button type="button" className="btn btn--primary btn--sm" onClick={handleSave} disabled={saving}>
          {saving ? '저장 중…' : isEdit ? '수정 완료' : '게시하기'}
        </button>
      </div>
    </div>
  );
}
