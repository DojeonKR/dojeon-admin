'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, clearTokens } from '@/lib/api';
import { fetchOverview, type SectionContext } from '@/lib/content-api';
import type { CourseSummary, LessonSummary, SectionSummary } from '@/lib/types';
import LessonEditor from './LessonEditor';
import Modal from './Modal';
import SectionDetail from './SectionDetail';
import { CourseForm, LessonForm, SectionForm } from './forms';
import UserInsights from './UserInsights';

type ModalState =
  | { kind: 'course'; item?: CourseSummary }
  | { kind: 'lesson'; courseId: number; item?: LessonSummary }
  | { kind: 'section'; lessonId: number; item?: SectionSummary }
  | null;

type AdminView = 'lessons' | 'content' | 'users';

export default function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof fetchOverview>> | null>(null);
  const [error, setError] = useState('');
  const [selectedSection, setSelectedSection] = useState<SectionContext | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [activeView, setActiveView] = useState<AdminView>('lessons');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await fetchOverview();
      setOverview(res);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearTokens();
        onLogout();
        return;
      }
      setError(err instanceof Error ? err.message : '불러오기에 실패했습니다.');
    }
  }, [onLogout]);

  useEffect(() => {
    load();
  }, [load]);

  async function removeEntity(path: string, label: string) {
    if (!confirm(`정말 삭제하시겠습니까?\n${label}\n\n하위 데이터(레슨/섹션/콘텐츠)도 함께 삭제됩니다.`))
      return;
    try {
      await api(path, { method: 'DELETE' });
      await load();
    } catch (err) {
      alert(err instanceof Error ? err.message : '삭제에 실패했습니다.');
    }
  }

  function closeModalAndReload() {
    setModal(null);
    load();
  }

  function logout() {
    clearTokens();
    onLogout();
  }

  return (
    <div>
      <div className="topbar">
        <div className="topbar-title">
          <h1>DOJEON 관리</h1>
          <nav className="admin-nav" aria-label="관리 메뉴">
            <button className={activeView === 'lessons' ? 'active' : ''} onClick={() => setActiveView('lessons')}>
              수업 편집
            </button>
            <button className={activeView === 'content' ? 'active' : ''} onClick={() => setActiveView('content')}>
              콘텐츠 관리
            </button>
            <button className={activeView === 'users' ? 'active' : ''} onClick={() => setActiveView('users')}>
              사용자 인사이트
            </button>
          </nav>
        </div>
        <div className="actions">
          {activeView === 'content' && <>
            <button className="primary" onClick={() => setModal({ kind: 'course' })}>
              + 새 코스
            </button>
            <button onClick={load}>새로고침</button>
          </>}
          <button onClick={logout}>로그아웃</button>
        </div>
      </div>

      {/* 다른 메뉴를 보고 와도 편집 중인 내용이 남도록 숨기기만 한다. */}
      <main hidden={activeView !== 'lessons'}>
        {error && <p className="error-text">{error}</p>}
        {!overview && !error && <p className="empty-hint">불러오는 중...</p>}
        {overview && <LessonEditor overview={overview} onChanged={load} />}
      </main>

      {activeView === 'users' && (
        <main className="insights-main">
          <UserInsights onUnauthorized={logout} />
        </main>
      )}
      {activeView === 'content' && <div className="main">
        <div className="tree-panel">
          {error && <p className="error-text">{error}</p>}
          {!overview && !error && <p className="empty-hint">불러오는 중...</p>}
          {overview && overview.courses.length === 0 && (
            <p className="empty-hint">
              코스가 없습니다.
              <br />
              상단의 &quot;+ 새 코스&quot;로 시작하세요.
            </p>
          )}
          {overview?.courses.map((course) => (
            <div key={course.id} className="tree-course">
              <div className="tree-row course-row">
                <span className="title">
                  {course.orderNum}. {course.title}
                </span>
                {!course.isActive && <span className="inactive-tag">비활성</span>}
                <span className="row-actions">
                  <button
                    className="small"
                    onClick={() => setModal({ kind: 'lesson', courseId: course.id })}
                  >
                    + 레슨
                  </button>
                  <button className="small" onClick={() => setModal({ kind: 'course', item: course })}>
                    수정
                  </button>
                  <button
                    className="small danger"
                    onClick={() => removeEntity(`/admin/courses/${course.id}`, `코스: ${course.title}`)}
                  >
                    삭제
                  </button>
                </span>
              </div>
              {course.lessons.map((lesson) => (
                <div key={lesson.id}>
                  <div className="tree-row lesson-row">
                    <span className="title">
                      {lesson.orderNum}. {lesson.title}
                    </span>
                    <span className="row-actions">
                      <button
                        className="small"
                        onClick={() => setModal({ kind: 'section', lessonId: lesson.id })}
                      >
                        + 섹션
                      </button>
                      <button
                        className="small"
                        onClick={() => setModal({ kind: 'lesson', courseId: course.id, item: lesson })}
                      >
                        수정
                      </button>
                      <button
                        className="small danger"
                        onClick={() =>
                          removeEntity(`/admin/lessons/${lesson.id}`, `레슨: ${lesson.title}`)
                        }
                      >
                        삭제
                      </button>
                    </span>
                  </div>
                  {lesson.sections.map((section) => {
                    const count =
                      section.counts.cards + section.counts.materials + section.counts.questions;
                    const isSelected = selectedSection?.section.id === section.id;
                    return (
                      <div
                        key={section.id}
                        className={`tree-row section-row ${isSelected ? 'selected' : ''}`}
                      >
                        <span className={`badge ${section.type}`}>{section.type}</span>
                        <span
                          className="title"
                          onClick={() =>
                            setSelectedSection({
                              course: { id: course.id, title: course.title },
                              lesson: { id: lesson.id, title: lesson.title },
                              section: {
                                id: section.id,
                                type: section.type,
                                title: section.title,
                                totalPages: section.totalPages,
                                orderNum: section.orderNum,
                              },
                            })
                          }
                        >
                          {section.title}
                        </span>
                        <span className="count-chip">{count}개</span>
                        <span className="row-actions">
                          <button
                            className="small"
                            onClick={() =>
                              setModal({ kind: 'section', lessonId: lesson.id, item: section })
                            }
                          >
                            수정
                          </button>
                          <button
                            className="small danger"
                            onClick={() =>
                              removeEntity(`/admin/sections/${section.id}`, `섹션: ${section.title}`)
                            }
                          >
                            삭제
                          </button>
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="detail-panel">
          {selectedSection === null ? (
            <p className="empty-hint">
              왼쪽 트리에서 섹션을 선택하면
              <br />
              콘텐츠(단어 카드 · 학습 자료 · 문제)를 확인하고 관리할 수 있습니다.
            </p>
          ) : (
            <SectionDetail context={selectedSection} onChanged={load} />
          )}
        </div>
      </div>}

      {modal?.kind === 'course' && (
        <Modal title={modal.item ? '코스 수정' : '새 코스'} onClose={() => setModal(null)}>
          <CourseForm
            initial={modal.item}
            onDone={closeModalAndReload}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.kind === 'lesson' && (
        <Modal title={modal.item ? '레슨 수정' : '새 레슨'} onClose={() => setModal(null)}>
          <LessonForm
            courseId={modal.courseId}
            initial={modal.item}
            onDone={closeModalAndReload}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.kind === 'section' && (
        <Modal title={modal.item ? '섹션 수정' : '새 섹션'} onClose={() => setModal(null)}>
          <SectionForm
            lessonId={modal.lessonId}
            initial={modal.item}
            onDone={closeModalAndReload}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </div>
  );
}
