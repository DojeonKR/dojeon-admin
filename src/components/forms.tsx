'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import type { Card, Material, Question, SectionType } from '@/lib/types';
import { SECTION_TYPE_LABELS } from '@/lib/types';

function useSubmit(run: () => Promise<void>, onDone: () => void) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await run();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : '요청에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }
  return { loading, error, submit };
}

function Footer({
  loading,
  onCancel,
  submitDisabled = false,
}: {
  loading: boolean;
  onCancel: () => void;
  submitDisabled?: boolean;
}) {
  return (
    <div className="modal-footer">
      <button type="button" onClick={onCancel}>
        취소
      </button>
      <button type="submit" className="primary" disabled={loading || submitDisabled}>
        {loading ? '저장 중...' : '저장'}
      </button>
    </div>
  );
}

function QuestionBlankPreview({ text }: { text: string }) {
  let blankNumber = 0;

  return text.split(/(_{3,})/g).map((part, index) => {
    if (!/_{3,}/.test(part)) return <span key={index}>{part}</span>;
    blankNumber += 1;
    return <mark key={index}>빈칸 {blankNumber}</mark>;
  });
}

/* ---------- 코스 ---------- */

export function CourseForm({
  initial,
  onDone,
  onCancel,
}: {
  initial?: { id: number; title: string; description: string | null; orderNum: number; isActive: boolean };
  onDone: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [orderNum, setOrderNum] = useState(initial?.orderNum ?? 0);
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);

  const { loading, error, submit } = useSubmit(async () => {
    const body = { title, description: description || undefined, orderNum, isActive };
    if (initial) {
      await api(`/admin/courses/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api('/admin/courses', { method: 'POST', body: JSON.stringify(body) });
    }
  }, onDone);

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label>제목</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div className="field">
        <label>설명 (선택)</label>
        <input value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="field">
          <label>순서 (orderNum)</label>
          <input
            type="number"
            min={0}
            value={orderNum}
            onChange={(e) => setOrderNum(Number(e.target.value))}
            required
          />
        </div>
        <div className="field">
          <label>활성화</label>
          <select value={isActive ? '1' : '0'} onChange={(e) => setIsActive(e.target.value === '1')}>
            <option value="1">활성</option>
            <option value="0">비활성</option>
          </select>
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
      <Footer loading={loading} onCancel={onCancel} />
    </form>
  );
}

/* ---------- 레슨 ---------- */

export function LessonForm({
  courseId,
  initial,
  onDone,
  onCancel,
}: {
  courseId: number;
  initial?: { id: number; title: string; subtitle: string | null; orderNum: number };
  onDone: () => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '');
  const [orderNum, setOrderNum] = useState(initial?.orderNum ?? 0);

  const { loading, error, submit } = useSubmit(async () => {
    const body = { title, subtitle: subtitle || undefined, orderNum };
    if (initial) {
      await api(`/admin/lessons/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api(`/admin/courses/${courseId}/lessons`, { method: 'POST', body: JSON.stringify(body) });
    }
  }, onDone);

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label>제목</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div className="field">
        <label>부제목 (선택)</label>
        <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} />
      </div>
      <div className="field">
        <label>순서 (orderNum)</label>
        <input
          type="number"
          min={0}
          value={orderNum}
          onChange={(e) => setOrderNum(Number(e.target.value))}
          required
        />
      </div>
      {error && <p className="error-text">{error}</p>}
      <Footer loading={loading} onCancel={onCancel} />
    </form>
  );
}

/* ---------- 섹션 ---------- */

export function SectionForm({
  lessonId,
  initial,
  onDone,
  onCancel,
}: {
  lessonId: number;
  initial?: { id: number; type: SectionType; title: string; totalPages: number; orderNum: number };
  onDone: () => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState<SectionType>(initial?.type ?? 'VOCAB');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [totalPages, setTotalPages] = useState(initial?.totalPages ?? 1);
  const [orderNum, setOrderNum] = useState(initial?.orderNum ?? 0);

  const { loading, error, submit } = useSubmit(async () => {
    const body = { type, title, totalPages, orderNum };
    if (initial) {
      await api(`/admin/sections/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api(`/admin/lessons/${lessonId}/sections`, { method: 'POST', body: JSON.stringify(body) });
    }
  }, onDone);

  return (
    <form onSubmit={submit}>
      <div className="form-row">
        <div className="field">
          <label>섹션 타입</label>
          <select value={type} onChange={(e) => setType(e.target.value as SectionType)}>
            {(Object.keys(SECTION_TYPE_LABELS) as SectionType[]).map((t) => (
              <option key={t} value={t}>
                {SECTION_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>제목</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label>총 페이지 수</label>
          <input
            type="number"
            min={1}
            value={totalPages}
            onChange={(e) => setTotalPages(Number(e.target.value))}
            required
          />
        </div>
        <div className="field">
          <label>순서 (orderNum)</label>
          <input
            type="number"
            min={0}
            value={orderNum}
            onChange={(e) => setOrderNum(Number(e.target.value))}
            required
          />
        </div>
      </div>
      {error && <p className="error-text">{error}</p>}
      <Footer loading={loading} onCancel={onCancel} />
    </form>
  );
}

/* ---------- 단어 카드 (VOCAB) ---------- */

export function CardForm({
  sectionId,
  initial,
  onDone,
  onCancel,
}: {
  sectionId: number;
  initial?: Card;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [wordFront, setWordFront] = useState(initial?.wordFront ?? '');
  const [wordBack, setWordBack] = useState(initial?.wordBack ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [audioUrl, setAudioUrl] = useState(initial?.audioUrl ?? '');
  const [sequence, setSequence] = useState(initial?.sequence ?? 0);
  const [localesText, setLocalesText] = useState(
    initial?.locales ? JSON.stringify(initial.locales, null, 2) : '',
  );

  const { loading, error, submit } = useSubmit(async () => {
    let locales: unknown;
    if (localesText.trim()) {
      locales = JSON.parse(localesText);
    }
    const body = {
      wordFront,
      wordBack,
      notes: notes || undefined,
      audioUrl: audioUrl || undefined,
      sequence,
      ...(locales !== undefined && { locales }),
    };
    if (initial) {
      await api(`/admin/cards/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api(`/admin/sections/${sectionId}/cards`, { method: 'POST', body: JSON.stringify(body) });
    }
  }, onDone);

  return (
    <form onSubmit={submit}>
      <div className="form-row">
        <div className="field">
          <label>앞면 (단어)</label>
          <input value={wordFront} onChange={(e) => setWordFront(e.target.value)} required />
        </div>
        <div className="field">
          <label>뒷면 (뜻)</label>
          <input value={wordBack} onChange={(e) => setWordBack(e.target.value)} required />
        </div>
      </div>
      <div className="field">
        <label>노트 (선택)</label>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="form-row">
        <div className="field">
          <label>오디오 URL (선택)</label>
          <input value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)} />
        </div>
        <div className="field">
          <label>순서 (sequence)</label>
          <input
            type="number"
            min={0}
            value={sequence}
            onChange={(e) => setSequence(Number(e.target.value))}
            required
          />
        </div>
      </div>
      <div className="field">
        <label>로케일 번역 JSON (선택, 예: {'{ "he": { "back": "..." } }'})</label>
        <textarea rows={4} value={localesText} onChange={(e) => setLocalesText(e.target.value)} />
      </div>
      {error && <p className="error-text">{error}</p>}
      <Footer loading={loading} onCancel={onCancel} />
    </form>
  );
}

/* ---------- 학습 자료 (GRAMMAR/READING/LISTENING) ---------- */

const MATERIAL_TYPE_HINTS: Record<string, string> = {
  GRAMMAR: 'GRAMMAR_TABLE',
  READING: 'READING_PASSAGE',
  LISTENING: 'LISTENING_AUDIO',
};

export function MaterialForm({
  sectionId,
  sectionType,
  initial,
  onDone,
  onCancel,
}: {
  sectionId: number;
  sectionType: SectionType;
  initial?: Material;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState(initial?.type ?? MATERIAL_TYPE_HINTS[sectionType] ?? '');
  const [sequence, setSequence] = useState(initial?.sequence ?? 0);
  const [isExtra, setIsExtra] = useState(initial?.isExtra ?? false);
  const [contentText, setContentText] = useState(
    initial ? JSON.stringify(initial.contentText, null, 2) : '{\n  \n}',
  );

  const { loading, error, submit } = useSubmit(async () => {
    const parsed = JSON.parse(contentText);
    const body = { type, sequence, isExtra, contentText: parsed };
    if (initial) {
      await api(`/admin/materials/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api(`/admin/sections/${sectionId}/materials`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    }
  }, onDone);

  return (
    <form onSubmit={submit}>
      <div className="form-row">
        <div className="field">
          <label>자료 타입 (예: {MATERIAL_TYPE_HINTS[sectionType] ?? 'GRAMMAR_TABLE'})</label>
          <input value={type} onChange={(e) => setType(e.target.value)} required />
        </div>
        <div className="field">
          <label>순서 (sequence)</label>
          <input
            type="number"
            min={0}
            value={sequence}
            onChange={(e) => setSequence(Number(e.target.value))}
            required
          />
        </div>
        <div className="field">
          <label>추가 자료 여부</label>
          <select value={isExtra ? '1' : '0'} onChange={(e) => setIsExtra(e.target.value === '1')}>
            <option value="0">기본</option>
            <option value="1">추가 자료</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label>본문 JSON (contentText)</label>
        <textarea rows={14} value={contentText} onChange={(e) => setContentText(e.target.value)} />
      </div>
      {error && <p className="error-text">{error}</p>}
      <Footer loading={loading} onCancel={onCancel} />
    </form>
  );
}

/* ---------- 문제 (QUIZ 등) ---------- */

export function QuestionForm({
  sectionId,
  initial,
  onDone,
  onCancel,
}: {
  sectionId: number;
  initial?: Question;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState(initial?.type ?? 'MCQ');
  const [questionText, setQuestionText] = useState(initial?.questionText ?? '');
  const [optionsText, setOptionsText] = useState(
    initial ? JSON.stringify(initial.options, null, 2) : '[\n  "보기1",\n  "보기2"\n]',
  );
  const [answers, setAnswers] = useState<string[]>(
    initial?.answers?.length ? initial.answers : [initial?.answer ?? ''],
  );
  const [explanation, setExplanation] = useState(initial?.explanation ?? '');
  const isFill = type.trim().toUpperCase() === 'FILL';
  const blankCount = questionText.match(/_{3,}/g)?.length ?? 0;
  const hasBlankCountMismatch = isFill && blankCount !== answers.length;

  const updateAnswer = (index: number, value: string) => {
    setAnswers((current) =>
      current.map((answer, answerIndex) => (answerIndex === index ? value : answer)),
    );
  };

  const addAnswer = () => setAnswers((current) => [...current, '']);

  const addMissingAnswers = () => {
    setAnswers((current) => {
      const missingCount = blankCount - current.length;
      return missingCount > 0 ? [...current, ...Array<string>(missingCount).fill('')] : current;
    });
  };

  const removeAnswer = (index: number) => {
    setAnswers((current) => current.filter((_, answerIndex) => answerIndex !== index));
  };

  const { loading, error, submit } = useSubmit(async () => {
    if (isFill && blankCount === 0) {
      throw new Error('FILL 문제 내용에 밑줄 3개 이상의 빈칸을 1개 이상 입력해 주세요.');
    }
    if (hasBlankCountMismatch) {
      throw new Error(
        `문제에서 감지한 빈칸 ${blankCount}개와 정답 필드 ${answers.length}개가 일치해야 합니다.`,
      );
    }

    const options = JSON.parse(optionsText);
    const normalizedAnswers = answers.map((answer) => answer.trim());
    if (isFill && normalizedAnswers.some((answer) => !answer)) {
      throw new Error('모든 빈칸의 정답을 입력해 주세요.');
    }
    const body = {
      type,
      questionText,
      options,
      ...(isFill
        ? { answers: normalizedAnswers }
        : { answer: normalizedAnswers[0] ?? '' }),
      explanation: explanation || undefined,
    };
    if (initial) {
      await api(`/admin/questions/${initial.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api(`/admin/sections/${sectionId}/questions`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    }
  }, onDone);

  return (
    <form onSubmit={submit}>
      <div className="form-row">
        <div className="field">
          <label>문제 타입 (예: MCQ)</label>
          <input value={type} onChange={(e) => setType(e.target.value)} required />
        </div>
        {!isFill && (
          <div className="field">
            <label>정답</label>
            <input
              value={answers[0] ?? ''}
              onChange={(e) => updateAnswer(0, e.target.value)}
              required
            />
          </div>
        )}
      </div>
      <div className="field">
        <label>문제 내용</label>
        <textarea
          rows={3}
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          required
        />
        {isFill && (
          <p className="field-help">연속된 밑줄 3개 이상(예: ______)을 빈칸 1개로 인식합니다.</p>
        )}
      </div>
      {isFill && (
        <div className="field question-answers-field">
          <div className="question-answers-heading">
            <div>
              <label>빈칸별 정답</label>
              <p>본문의 빈칸 순서와 같은 순서로 정답을 입력해 주세요.</p>
            </div>
            <button type="button" className="small" onClick={addAnswer}>
              + 정답 필드 추가
            </button>
          </div>
          <div
            className={`blank-count-status ${hasBlankCountMismatch ? 'mismatch' : 'matched'}`}
            aria-live="polite"
          >
            <span className="blank-count-status-icon" aria-hidden="true">
              {hasBlankCountMismatch ? '!' : '✓'}
            </span>
            <div>
              <strong>
                본문 빈칸 {blankCount}개 · 정답 필드 {answers.length}개
              </strong>
              <p>
                {blankCount === 0
                  ? '문제 내용에 빈칸 표기를 추가해야 저장할 수 있습니다.'
                  : blankCount > answers.length
                    ? `정답 필드가 ${blankCount - answers.length}개 부족합니다.`
                    : blankCount < answers.length
                      ? `정답 필드가 ${answers.length - blankCount}개 많습니다. 불필요한 필드를 삭제하거나 본문에 빈칸을 추가하세요.`
                      : '빈칸 수와 정답 필드 수가 일치합니다.'}
              </p>
            </div>
            {blankCount > answers.length && (
              <button type="button" className="small" onClick={addMissingAnswers}>
                부족한 {blankCount - answers.length}개 추가
              </button>
            )}
          </div>
          {blankCount > 0 && (
            <div className="question-blank-preview">
              <span>빈칸 순서 미리보기</span>
              <p>
                <QuestionBlankPreview text={questionText} />
              </p>
            </div>
          )}
          <div className="question-answers-list">
            {answers.map((answer, index) => (
              <div
                className={`question-answer-row ${index >= blankCount ? 'extra' : ''}`}
                key={index}
              >
                <span className="question-answer-index">빈칸 {index + 1}</span>
                <input
                  value={answer}
                  onChange={(e) => updateAnswer(index, e.target.value)}
                  aria-label={`빈칸 ${index + 1} 정답`}
                  required
                />
                <button
                  type="button"
                  className="small danger"
                  onClick={() => removeAnswer(index)}
                  disabled={answers.length === 1}
                  aria-label={`빈칸 ${index + 1} 정답 필드 삭제`}
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="field">
        <label>선택지 JSON (options)</label>
        <textarea rows={6} value={optionsText} onChange={(e) => setOptionsText(e.target.value)} />
      </div>
      <div className="field">
        <label>해설 (선택)</label>
        <textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
      </div>
      {error && <p className="error-text">{error}</p>}
      <Footer loading={loading} onCancel={onCancel} submitDisabled={hasBlankCountMismatch} />
    </form>
  );
}
