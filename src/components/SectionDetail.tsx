'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchSectionContents, type SectionContext } from '@/lib/content-api';
import { api } from '@/lib/api';
import type { Card, Material, Question, SectionContents } from '@/lib/types';
import { SECTION_TYPE_LABELS } from '@/lib/types';
import Modal from './Modal';
import { CardForm, MaterialForm, QuestionForm } from './forms';

type ModalState =
  | { kind: 'card'; item?: Card }
  | { kind: 'material'; item?: Material }
  | { kind: 'question'; item?: Question }
  | null;

function JsonPreview({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span style={{ color: 'var(--muted)' }}>-</span>;
  return <pre className="json-preview">{JSON.stringify(value, null, 2)}</pre>;
}

export default function SectionDetail({
  context,
  onChanged,
}: {
  context: SectionContext;
  onChanged: () => void;
}) {
  const sectionId = context.section.id;
  const [data, setData] = useState<SectionContents | null>(null);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<ModalState>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await fetchSectionContents(sectionId, context);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '불러오기에 실패했습니다.');
    }
  }, [sectionId, context]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  async function remove(kind: 'cards' | 'materials' | 'questions', id: number, label: string) {
    if (!confirm(`정말 삭제하시겠습니까?\n${label}`)) return;
    const path =
      kind === 'cards'
        ? `/admin/cards/${id}`
        : kind === 'materials'
          ? `/admin/materials/${id}`
          : `/admin/questions/${id}`;
    try {
      await api(path, { method: 'DELETE' });
      await load();
      onChanged();
    } catch (err) {
      alert(err instanceof Error ? err.message : '삭제에 실패했습니다.');
    }
  }

  function closeModalAndReload() {
    setModal(null);
    load();
    onChanged();
  }

  if (error) return <p className="error-text">{error}</p>;
  if (!data) return <p className="empty-hint">불러오는 중...</p>;

  const { section, cards, materials, questions } = data;
  const typeLabel = SECTION_TYPE_LABELS[section.type];

  return (
    <div>
      <div className="detail-header">
        <div>
          <div className="breadcrumb">
            {section.lesson.course.title} &gt; {section.lesson.title}
          </div>
          <h2>
            <span className={`badge ${section.type}`} style={{ marginRight: 8 }}>
              {typeLabel}
            </span>
            {section.title} <span style={{ color: 'var(--muted)', fontWeight: 400 }}>#{section.id}</span>
          </h2>
        </div>
      </div>

      {/* 단어 카드 */}
      <div className="content-group">
        <h3>
          단어 카드 ({cards.length})
          <button className="primary small" onClick={() => setModal({ kind: 'card' })}>
            + 카드 추가
          </button>
        </h3>
        {cards.length === 0 ? (
          <p className="empty-hint">등록된 카드가 없습니다.</p>
        ) : (
          <table className="content-table">
            <thead>
              <tr>
                <th>순서</th>
                <th>앞면</th>
                <th>뒷면</th>
                <th>노트</th>
                <th>오디오</th>
                <th>번역(locales)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {cards.map((c) => (
                <tr key={c.id}>
                  <td>{c.sequence}</td>
                  <td>{c.wordFront}</td>
                  <td>{c.wordBack}</td>
                  <td>{c.notes ?? '-'}</td>
                  <td>{c.audioUrl ? <a href={c.audioUrl} target="_blank">듣기</a> : '-'}</td>
                  <td style={{ maxWidth: 240 }}>
                    <JsonPreview value={c.locales} />
                  </td>
                  <td className="actions-cell">
                    <button className="small" onClick={() => setModal({ kind: 'card', item: c })}>
                      수정
                    </button>{' '}
                    <button
                      className="small danger"
                      onClick={() => remove('cards', c.id, `카드: ${c.wordFront}`)}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 학습 자료 */}
      <div className="content-group">
        <h3>
          학습 자료 ({materials.length})
          <button className="primary small" onClick={() => setModal({ kind: 'material' })}>
            + 자료 추가
          </button>
        </h3>
        {materials.length === 0 ? (
          <p className="empty-hint">등록된 자료가 없습니다.</p>
        ) : (
          <table className="content-table">
            <thead>
              <tr>
                <th>순서</th>
                <th>타입</th>
                <th>추가자료</th>
                <th>본문 (contentText)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td>{m.sequence}</td>
                  <td>{m.type}</td>
                  <td>{m.isExtra ? 'O' : '-'}</td>
                  <td>
                    <JsonPreview value={m.contentText} />
                  </td>
                  <td className="actions-cell">
                    <button className="small" onClick={() => setModal({ kind: 'material', item: m })}>
                      수정
                    </button>{' '}
                    <button
                      className="small danger"
                      onClick={() => remove('materials', m.id, `자료 #${m.id} (${m.type})`)}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 문제 */}
      <div className="content-group">
        <h3>
          문제 ({questions.length})
          <button className="primary small" onClick={() => setModal({ kind: 'question' })}>
            + 문제 추가
          </button>
        </h3>
        {questions.length === 0 ? (
          <p className="empty-hint">등록된 문제가 없습니다.</p>
        ) : (
          <table className="content-table">
            <thead>
              <tr>
                <th>타입</th>
                <th>문제</th>
                <th>선택지</th>
                <th>정답</th>
                <th>해설</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr key={q.id}>
                  <td>{q.type}</td>
                  <td>{q.questionText}</td>
                  <td style={{ maxWidth: 240 }}>
                    <JsonPreview value={q.options} />
                  </td>
                  <td>
                    {q.type.toUpperCase() === 'FILL' ? (
                      <ol className="question-answer-summary">
                        {(q.answers?.length ? q.answers : [q.answer]).map((answer, index) => (
                          <li key={`${q.id}-${index}`}>{answer}</li>
                        ))}
                      </ol>
                    ) : (
                      q.answer
                    )}
                  </td>
                  <td>{q.explanation ?? '-'}</td>
                  <td className="actions-cell">
                    <button className="small" onClick={() => setModal({ kind: 'question', item: q })}>
                      수정
                    </button>{' '}
                    <button
                      className="small danger"
                      onClick={() => remove('questions', q.id, `문제: ${q.questionText.slice(0, 30)}`)}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modal?.kind === 'card' && (
        <Modal
          title={modal.item ? '단어 카드 수정' : '단어 카드 추가'}
          onClose={() => setModal(null)}
        >
          <CardForm
            sectionId={section.id}
            initial={modal.item}
            onDone={closeModalAndReload}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.kind === 'material' && (
        <Modal
          title={modal.item ? '학습 자료 수정' : '학습 자료 추가'}
          onClose={() => setModal(null)}
        >
          <MaterialForm
            sectionId={section.id}
            sectionType={section.type}
            initial={modal.item}
            onDone={closeModalAndReload}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
      {modal?.kind === 'question' && (
        <Modal title={modal.item ? '문제 수정' : '문제 추가'} onClose={() => setModal(null)}>
          <QuestionForm
            sectionId={section.id}
            initial={modal.item}
            onDone={closeModalAndReload}
            onCancel={() => setModal(null)}
          />
        </Modal>
      )}
    </div>
  );
}
