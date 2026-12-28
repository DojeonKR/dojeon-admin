'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchSectionContents } from '@/lib/content-api';
import { draftProblems, toSectionDraft, type SectionDraft } from '@/lib/lesson-draft';
import { refreshAnnotations, saveSectionDraft } from '@/lib/lesson-save';
import type { LessonSummary, Overview, SectionContents, SectionSummary } from '@/lib/types';
import { SECTION_TYPE_LABELS } from '@/lib/types';
import AppPreview from './AppPreview';
import { CardListEditor, ExtraQuestionsEditor, MaterialEditor } from './lesson-fields';

const LEAVE_MESSAGE = '저장하지 않은 변경 사항이 있습니다. 저장하지 않고 이동할까요?';

interface Selection {
  courseTitle: string;
  courseId: number;
  lesson: LessonSummary;
}

function countContents(section: SectionSummary): number {
  return section.type === 'VOCAB' ? section.counts.cards : section.counts.questions;
}

export default function LessonEditor({
  overview,
  onChanged,
}: {
  overview: Overview;
  onChanged: () => void;
}) {
  const [lessonId, setLessonId] = useState<number | null>(null);

  const selection = useMemo<Selection | null>(() => {
    for (const course of overview.courses) {
      const lesson = course.lessons.find((entry) => entry.id === lessonId);
      if (lesson) return { courseTitle: course.title, courseId: course.id, lesson };
    }
    return null;
  }, [overview, lessonId]);

  if (selection) {
    return (
      <LessonWorkspace
        key={selection.lesson.id}
        selection={selection}
        onBack={() => setLessonId(null)}
        onChanged={onChanged}
      />
    );
  }

  return (
    <div className="lesson-home">
      {overview.courses.length === 0 && <p className="empty-hint">코스가 없습니다.</p>}
      {overview.courses.map((course) => (
        <section key={course.id} className="lesson-course">
          <h2>
            {course.title}
            {!course.isActive && <span className="inactive-tag">비활성</span>}
          </h2>
          {course.lessons.length === 0 ? (
            <p className="lesson-course-empty">아직 레슨이 없습니다.</p>
          ) : (
            <div className="lesson-grid">
              {course.lessons.map((lesson) => {
                const words = lesson.sections.reduce((sum, item) => sum + item.counts.cards, 0);
                const questions = lesson.sections.reduce(
                  (sum, item) => sum + item.counts.questions,
                  0,
                );
                return (
                  <button
                    key={lesson.id}
                    className="lesson-card"
                    onClick={() => setLessonId(lesson.id)}
                  >
                    <span className="lesson-card-number">{lesson.orderNum}</span>
                    <strong>{lesson.title}</strong>
                    {lesson.subtitle && <span>{lesson.subtitle}</span>}
                    <small>
                      섹션 {lesson.sections.length} · 단어 {words} · 문제 {questions}
                    </small>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function LessonWorkspace({
  selection,
  onBack,
  onChanged,
}: {
  selection: Selection;
  onBack: () => void;
  onChanged: () => void;
}) {
  const { courseId, courseTitle, lesson } = selection;
  const [sectionId, setSectionId] = useState<number | null>(lesson.sections[0]?.id ?? null);
  const [original, setOriginal] = useState<SectionContents | null>(null);
  const [draft, setDraft] = useState<SectionDraft | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewVersion, setPreviewVersion] = useState(0);

  const section = lesson.sections.find((entry) => entry.id === sectionId) ?? null;
  const problems = useMemo(() => (draft ? draftProblems(draft) : []), [draft]);

  const load = useCallback(async () => {
    if (!section) return;
    setError('');
    try {
      const contents = await fetchSectionContents(section.id, {
        course: { id: courseId, title: courseTitle },
        lesson: { id: lesson.id, title: lesson.title },
        section,
      });
      setOriginal(contents);
      setDraft(toSectionDraft(contents));
      setIsDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : '불러오기에 실패했습니다.');
    }
    // section 객체는 트리를 새로 불러올 때마다 바뀌므로 id 기준으로만 다시 불러온다.
  }, [sectionId, courseId, courseTitle, lesson.id, lesson.title]);

  useEffect(() => {
    setOriginal(null);
    setDraft(null);
    setNotice('');
    load();
  }, [load]);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  const update = useCallback((change: (next: SectionDraft) => void) => {
    setDraft((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      change(next);
      return next;
    });
    setIsDirty(true);
    setNotice('');
  }, []);

  function leave(action: () => void) {
    if (isDirty && !confirm(LEAVE_MESSAGE)) return;
    action();
  }

  function reset() {
    if (!original || !confirm('마지막으로 저장한 상태로 되돌릴까요?')) return;
    setDraft(toSectionDraft(original));
    setIsDirty(false);
    setError('');
  }

  async function save() {
    if (!original || !draft) return;
    setSaving(true);
    setError('');
    setNotice('');
    const saved = structuredClone(draft);
    try {
      await saveSectionDraft(original, saved);
    } catch (err) {
      // 일부만 저장됐을 수 있다. 새로 받은 id를 유지해 다시 저장할 때 중복되지 않게 한다.
      setDraft(saved);
      setError(
        `${err instanceof Error ? err.message : '저장에 실패했습니다.'} 일부만 저장됐을 수 있으니 다시 저장해 주세요.`,
      );
      setSaving(false);
      return;
    }
    await load();
    setPreviewVersion((version) => version + 1);
    onChanged();
    try {
      await refreshAnnotations(original.section.id);
      setNotice('저장했습니다. 앱에 바로 반영됩니다.');
    } catch {
      setNotice('저장했습니다. 앱에 바로 반영되지만, 바꾼 문장의 MARK 표시는 갱신하지 못했습니다.');
    }
    setSaving(false);
  }

  return (
    <div className="lesson-workspace">
      <div className="lesson-header">
        <button onClick={() => leave(onBack)}>← 전체 레슨</button>
        <div>
          <div className="breadcrumb">{courseTitle}</div>
          <h2>
            {lesson.title}
            {lesson.subtitle && <span> {lesson.subtitle}</span>}
          </h2>
        </div>
      </div>

      <div className="lesson-columns">
        <nav className="lesson-sections" aria-label="섹션">
          {lesson.sections.map((entry) => (
            <button
              key={entry.id}
              className={entry.id === sectionId ? 'active' : ''}
              aria-current={entry.id === sectionId}
              onClick={() => entry.id !== sectionId && leave(() => setSectionId(entry.id))}
            >
              <span className={`badge ${entry.type}`}>{SECTION_TYPE_LABELS[entry.type]}</span>
              <span className="title">{entry.title}</span>
              <span className="count-chip">{countContents(entry)}</span>
            </button>
          ))}
        </nav>

        <div className="lesson-body">
          {!section && <p className="empty-hint">이 레슨에는 섹션이 없습니다.</p>}
          {section && !draft && !error && <p className="empty-hint">불러오는 중...</p>}
          {!draft && error && <p className="error-text">{error}</p>}
          {draft && original && (
            <>
              <fieldset disabled={saving}>
                {(original.section.type === 'VOCAB' || draft.cards.length > 0) && (
                  <CardListEditor cards={draft.cards} update={update} />
                )}
                {draft.materials.map((material, index) => (
                  <MaterialEditor
                    key={material.key}
                    material={material}
                    update={(change) => update((next) => change(next.materials[index]))}
                  />
                ))}
                {draft.extraQuestions.length > 0 && (
                  <ExtraQuestionsEditor questions={draft.extraQuestions} update={update} />
                )}
              </fieldset>

              <div className="save-bar">
                <div aria-live="polite">
                  {error ? (
                    <p className="error-text">{error}</p>
                  ) : problems.length > 0 ? (
                    <p className="error-text">
                      {problems[0]}
                      {problems.length > 1 && ` 외 ${problems.length - 1}건`}
                    </p>
                  ) : (
                    <p>{notice || (isDirty ? '저장하지 않은 변경 사항이 있습니다.' : '변경 사항이 없습니다.')}</p>
                  )}
                </div>
                <button onClick={reset} disabled={!isDirty || saving}>
                  되돌리기
                </button>
                <button
                  className="primary"
                  onClick={save}
                  disabled={!isDirty || saving || problems.length > 0}
                >
                  {saving ? '저장 중...' : '저장하고 앱에 반영'}
                </button>
              </div>
            </>
          )}
        </div>

        <AppPreview version={previewVersion} />
      </div>
    </div>
  );
}
