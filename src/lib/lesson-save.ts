import { api, ApiError } from './api';
import {
  isSameQuestion,
  listItems,
  toCardBody,
  toContentText,
  toQuestionBody,
  toSectionDraft,
  type SectionDraft,
} from './lesson-draft';
import type { SectionContents } from './types';

const send = <T>(method: string, path: string, body?: unknown) =>
  api<T>(path, { method, ...(body !== undefined && { body: JSON.stringify(body) }) });

/** 다시 저장할 때 이미 지워진 항목은 성공으로 본다. */
async function remove(path: string) {
  try {
    await send('DELETE', path);
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 404)) throw err;
  }
}

/**
 * 섹션 초안을 저장한다. 바뀐 항목만 요청하고 기존 id를 유지해서 학습 기록과 스크랩을 보존한다.
 * 새로 만든 항목의 id는 draft에 바로 기록하므로, 중간에 실패한 뒤 다시 저장해도 중복 생성되지 않는다.
 */
export async function saveSectionDraft(
  original: SectionContents,
  draft: SectionDraft,
): Promise<void> {
  const sectionId = original.section.id;

  // 단어 카드
  const savedCards = new Map(original.cards.map((card) => [card.id, card]));
  const before = new Map(
    toSectionDraft(original).cards.map((card) => [
      card.id,
      JSON.stringify(toCardBody(card, savedCards.get(card.id!)!.sequence)),
    ]),
  );
  for (const [index, card] of draft.cards.entries()) {
    const body = toCardBody(card, index + 1);
    if (card.id === null) {
      const created = await send<{ id: number }>('POST', `/admin/sections/${sectionId}/cards`, body);
      card.id = created.id;
    } else if (before.get(card.id) !== JSON.stringify(body)) {
      await send('PATCH', `/admin/cards/${card.id}`, body);
    }
  }
  const keptCards = new Set(draft.cards.map((card) => card.id));
  for (const card of original.cards) {
    if (!keptCards.has(card.id)) await remove(`/admin/cards/${card.id}`);
  }
  if (
    original.section.type === 'VOCAB' &&
    draft.cards.length > 0 &&
    draft.cards.length !== original.cards.length
  ) {
    await send('PATCH', `/admin/sections/${sectionId}`, { totalPages: draft.cards.length });
  }

  // 학습 자료
  for (const material of draft.materials) {
    const saved = original.materials.find((entry) => entry.id === material.id);
    const contentText = toContentText(material);
    if (JSON.stringify(saved?.contentText) !== JSON.stringify(contentText)) {
      await send('PATCH', `/admin/materials/${material.id}`, { contentText });
    }
  }

  // 자료 속 문항과 짝이 되는 문제
  const savedQuestions = new Map(original.questions.map((question) => [question.id, question]));
  const keptQuestions = new Set(draft.extraQuestions.map((question) => question.id));
  for (const { item, kind } of listItems(draft)) {
    const body = toQuestionBody(item, kind);
    if (body === null) continue;
    if (item.questionId === null) {
      const created = await send<{ id: number }>(
        'POST',
        `/admin/sections/${sectionId}/questions`,
        body,
      );
      item.questionId = created.id;
    } else {
      const saved = savedQuestions.get(item.questionId);
      if (!saved || !isSameQuestion(saved, body)) {
        await send('PATCH', `/admin/questions/${item.questionId}`, body);
      }
    }
    keptQuestions.add(item.questionId);
  }
  for (const question of draft.extraQuestions) {
    const saved = savedQuestions.get(question.id);
    const isFill = question.type.toUpperCase() === 'FILL';
    const body = {
      type: question.type,
      questionText: question.questionText.trim(),
      options: question.options,
      ...(isFill ? { answers: question.answers } : { answer: question.answers[0] ?? '' }),
    };
    if (!saved || !isSameQuestion(saved, body)) {
      await send('PATCH', `/admin/questions/${question.id}`, body);
    }
  }
  for (const question of original.questions) {
    if (!keptQuestions.has(question.id)) await remove(`/admin/questions/${question.id}`);
  }
}

/** MARK VOCAB / MARK GRAMMAR 표시를 새 문장 기준으로 다시 분석하도록 요청한다. */
export async function refreshAnnotations(sectionId: number): Promise<void> {
  await send('POST', '/nlp/content/catalog/sync', { sectionId });
  await send('POST', '/nlp/content/analyze', { sectionId });
}
