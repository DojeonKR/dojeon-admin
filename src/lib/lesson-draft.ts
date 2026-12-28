import type { Card, Material, Question, SectionContents } from './types';

/**
 * 수업 편집용 초안 모델.
 *
 * 연습 문항은 학습 자료 JSON(contentText.practices / contentText.questions)과
 * section_questions 테이블 양쪽에 저장되고, 앱은 문장·보기가 같은 문항을 하나로 합쳐서 보여 준다.
 * 한쪽만 바꾸면 예전 문항이 함께 노출되므로, 초안의 문항은 짝이 되는 문제 id(questionId)를 들고 다닌다.
 */

export type PracticeKind = 'choose' | 'fill' | 'free' | 'cards';

export const PRACTICE_KIND_LABELS: Record<PracticeKind, string> = {
  choose: '선택',
  fill: '입력',
  free: '쓰기',
  cards: '카드',
};

const QUESTION_TYPE_BY_KIND: Record<PracticeKind, string | null> = {
  choose: 'MCQ',
  fill: 'FILL',
  free: 'FREE',
  cards: null,
};

type Raw = Record<string, unknown>;

export interface CardDraft {
  key: string;
  id: number | null;
  wordFront: string;
  wordBack: string;
  notes: string;
  heBack: string;
  heNotes: string;
  audioUrl: string;
  locales: Raw;
}

export interface ItemDraft {
  key: string;
  questionId: number | null;
  prompt: string;
  options: string[];
  /** choose·fill은 정답, free·cards는 예시 답안(sample) */
  answers: string[];
  raw: Raw;
}

export interface PracticeDraft {
  key: string;
  kind: PracticeKind;
  label: string;
  fixedQuestion: string;
  items: ItemDraft[];
  raw: Raw;
}

export interface LineDraft {
  key: string;
  speaker: string;
  ko: string;
  en: string;
  he: string;
  raw: Raw;
}

export interface TableRowDraft {
  key: string;
  condition: string;
  form: string;
  examples: string;
  raw: Raw;
}

export interface MaterialDraft {
  key: string;
  id: number;
  type: string;
  title: string;
  explanationHe: string;
  explanationEn: string;
  table: { headers: string[]; rows: TableRowDraft[]; raw: Raw } | null;
  dialogues: { key: string; lines: LineDraft[]; raw: Raw }[] | null;
  /** 읽기 지문·듣기 대본. 한 줄에 한 문장, 대화는 "화자: 문장" */
  passage: string | null;
  practices: PracticeDraft[] | null;
  questions: (ItemDraft & { kind: PracticeKind })[] | null;
  raw: Raw;
}

export interface ExtraQuestionDraft {
  key: string;
  id: number;
  type: string;
  questionText: string;
  options: string[];
  answers: string[];
}

export interface SectionDraft {
  cards: CardDraft[];
  materials: MaterialDraft[];
  /** 학습 자료와 짝이 없는 문제 */
  extraQuestions: ExtraQuestionDraft[];
}

let keySeed = 0;
export function newKey(): string {
  keySeed += 1;
  return `draft-${keySeed}`;
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');
const textList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
const rawList = (value: unknown): Raw[] =>
  Array.isArray(value)
    ? value.filter((entry): entry is Raw => Boolean(entry) && typeof entry === 'object')
    : [];
const toRaw = (value: unknown): Raw =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {};

function toKind(value: unknown): PracticeKind {
  const kind = text(value).toLowerCase();
  return kind === 'choose' || kind === 'fill' || kind === 'cards' ? kind : 'free';
}

function explanationText(content: Raw, lang: string): string {
  return text(rawList(content.explanations).find((entry) => entry.lang === lang)?.text);
}

function toCardDraft(card: Card): CardDraft {
  const locales = toRaw(card.locales);
  const he = toRaw(locales.he);
  return {
    key: newKey(),
    id: card.id,
    wordFront: card.wordFront,
    wordBack: card.wordBack,
    notes: card.notes ?? '',
    heBack: text(he.back),
    heNotes: text(he.notes),
    audioUrl: card.audioUrl ?? '',
    locales,
  };
}

/* ---------- 불러오기 ---------- */

export function toSectionDraft(contents: SectionContents): SectionDraft {
  const unmatched = [...contents.questions];

  function takeQuestionId(kind: PracticeKind, prompt: string): number | null {
    const type = QUESTION_TYPE_BY_KIND[kind];
    if (type === null) return null;
    const index = unmatched.findIndex(
      (question) =>
        question.type.toUpperCase() === type && question.questionText.trim() === prompt.trim(),
    );
    return index === -1 ? null : unmatched.splice(index, 1)[0].id;
  }

  function toItemDraft(raw: Raw, kind: PracticeKind): ItemDraft {
    const prompt = text(raw.prompt) || text(raw.questionText);
    const answers = textList(raw.answers);
    const single = text(raw.answer) || text(raw.sample);
    return {
      key: newKey(),
      questionId: takeQuestionId(kind, prompt),
      prompt,
      options: textList(raw.options),
      answers: answers.length > 0 ? answers : [single],
      raw,
    };
  }

  const materials = contents.materials.map((material): MaterialDraft => {
    const content = toRaw(material.contentText);
    const table = toRaw(content.table);
    const isPassage = 'body' in content || 'transcript' in content || 'dialogue' in content;
    return {
      key: newKey(),
      id: material.id,
      type: material.type,
      title: text(content.title),
      explanationHe: explanationText(content, 'he'),
      explanationEn: explanationText(content, 'en'),
      table: Array.isArray(table.rows)
        ? {
            headers: textList(table.headers),
            rows: rawList(table.rows).map((row) => ({
              key: newKey(),
              condition: text(row.condition),
              form: text(row.form),
              examples: textList(row.examples).join('\n'),
              raw: row,
            })),
            raw: table,
          }
        : null,
      dialogues: Array.isArray(content.dialogues)
        ? rawList(content.dialogues).map((dialogue) => ({
            key: newKey(),
            lines: rawList(dialogue.lines).map((line) => ({
              key: newKey(),
              speaker: text(line.speaker),
              ko: text(line.ko),
              en: text(line.en),
              he: text(line.he),
              raw: line,
            })),
            raw: dialogue,
          }))
        : null,
      passage: isPassage ? readPassage(content) : null,
      practices: Array.isArray(content.practices)
        ? rawList(content.practices).map((practice) => {
            const kind = toKind(practice.kind);
            return {
              key: newKey(),
              kind,
              label: text(practice.label),
              fixedQuestion: text(practice.fixedQuestion),
              items: rawList(practice.items).map((item) => toItemDraft(item, kind)),
              raw: practice,
            };
          })
        : null,
      questions: Array.isArray(content.questions)
        ? rawList(content.questions).map((question) => {
            const kind = toKind(question.kind);
            return { ...toItemDraft(question, kind), kind };
          })
        : null,
      raw: content,
    };
  });

  return {
    cards: contents.cards.map(toCardDraft),
    materials,
    extraQuestions: unmatched.map((question) => ({
      key: newKey(),
      id: question.id,
      type: question.type,
      questionText: question.questionText,
      options: textList(question.options),
      answers: question.answers?.length ? question.answers : [question.answer],
    })),
  };
}

/** 앱은 dialogue → body 순서로 지문을 읽는다. */
function readPassage(content: Raw): string {
  const dialogue = rawList(content.dialogue);
  if (dialogue.length > 0) {
    return dialogue
      .map((line) => (text(line.speaker) ? `${text(line.speaker)}: ${text(line.ko)}` : text(line.ko)))
      .join('\n');
  }
  return text(content.body) || text(content.transcript);
}

/* ---------- 저장 형태로 변환 ---------- */

/** 원래 없던 키는 값이 있을 때만 추가해서, 편집하지 않은 자료의 JSON 모양을 유지한다. */
function assign(target: Raw, key: string, value: unknown, isEmpty: boolean) {
  if (key in target || !isEmpty) target[key] = value;
}

function answerValues(item: ItemDraft): string[] {
  return item.answers.map((answer) => answer.trim()).filter((answer) => answer.length > 0);
}

function fromItemDraft(item: ItemDraft, kind: PracticeKind, promptKey: string): Raw {
  const raw: Raw = { ...item.raw, [promptKey]: item.prompt };
  const answers = answerValues(item);
  assign(raw, 'options', item.options, item.options.length === 0);
  if (kind === 'free' || kind === 'cards') {
    if ('answers' in raw) raw.answers = answers;
    else raw.sample = answers[0] ?? '';
  } else if ('answer' in raw) {
    raw.answer = answers[0] ?? '';
  } else if (promptKey === 'questionText' && kind === 'choose') {
    raw.answer = answers[0] ?? '';
  } else {
    raw.answers = answers;
  }
  return raw;
}

export function toContentText(material: MaterialDraft): Raw {
  const content: Raw = { ...material.raw };
  assign(content, 'title', material.title, material.title === '');

  const explanations = rawList(content.explanations).map((entry) => ({ ...entry }));
  for (const [lang, value] of [
    ['he', material.explanationHe],
    ['en', material.explanationEn],
  ]) {
    const existing = explanations.find((entry) => entry.lang === lang);
    if (existing) existing.text = value;
    else if (value.trim()) explanations.push({ lang, text: value });
  }
  assign(content, 'explanations', explanations, explanations.length === 0);

  if (material.table) {
    content.table = {
      ...material.table.raw,
      headers: material.table.headers,
      rows: material.table.rows.map((row) => ({
        ...row.raw,
        condition: row.condition,
        form: row.form,
        examples: row.examples
          .split('\n')
          .map((example) => example.trim())
          .filter(Boolean),
      })),
    };
  }

  if (material.dialogues) {
    content.dialogues = material.dialogues.map((dialogue) => ({
      ...dialogue.raw,
      lines: dialogue.lines.map((line) => {
        const raw: Raw = { ...line.raw, speaker: line.speaker, ko: line.ko };
        assign(raw, 'en', line.en, line.en === '');
        assign(raw, 'he', line.he, line.he === '');
        return raw;
      }),
    }));
  }

  if (material.passage !== null && material.passage !== readPassage(material.raw)) {
    const lines = material.passage
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const parsed = lines.map((line) => line.match(/^([^:：]{1,20})[:：]\s*(.+)$/));
    const isDialogue = lines.length > 0 && parsed.every(Boolean);
    const passage = lines.join('\n');
    if ('body' in content || !('transcript' in content)) content.body = passage;
    if ('transcript' in content) content.transcript = passage;
    if (isDialogue) {
      content.dialogue = parsed.map((match) => ({ speaker: match![1].trim(), ko: match![2] }));
    } else {
      delete content.dialogue;
    }
  }

  if (material.practices) {
    content.practices = material.practices.map((practice) => {
      const raw: Raw = { ...practice.raw, kind: practice.kind, label: practice.label };
      assign(raw, 'fixedQuestion', practice.fixedQuestion || null, practice.fixedQuestion === '');
      raw.items = practice.items.map((item) => fromItemDraft(item, practice.kind, 'prompt'));
      return raw;
    });
  }
  if (material.questions) {
    content.questions = material.questions.map((question) => ({
      ...fromItemDraft(question, question.kind, 'questionText'),
      kind: question.kind,
    }));
  }
  return content;
}

export interface QuestionBody {
  type: string;
  questionText: string;
  options: string[];
  answer?: string;
  answers?: string[];
}

export function toQuestionBody(item: ItemDraft, kind: PracticeKind): QuestionBody | null {
  const type = QUESTION_TYPE_BY_KIND[kind];
  if (type === null) return null;
  const answers = answerValues(item);
  return {
    type,
    questionText: item.prompt.trim(),
    options: item.options,
    ...(kind === 'fill' ? { answers } : { answer: answers[0] ?? '' }),
  };
}

export function isSameQuestion(question: Question, body: QuestionBody): boolean {
  const answers = question.answers?.length ? question.answers : [question.answer];
  return (
    question.type === body.type &&
    question.questionText === body.questionText &&
    JSON.stringify(question.options ?? []) === JSON.stringify(body.options) &&
    JSON.stringify(answers) === JSON.stringify(body.answers ?? [body.answer])
  );
}

/** 초안에 남아 있는 연습·이해 문항 전체 */
export function listItems(draft: SectionDraft): { item: ItemDraft; kind: PracticeKind }[] {
  return draft.materials.flatMap((material) => [
    ...(material.practices ?? []).flatMap((practice) =>
      practice.items.map((item) => ({ item, kind: practice.kind })),
    ),
    ...(material.questions ?? []).map((question) => ({ item: question, kind: question.kind })),
  ]);
}

export function toCardBody(card: CardDraft, sequence: number) {
  const he = { ...toRaw(card.locales.he), back: card.heBack.trim(), notes: card.heNotes.trim() || null };
  const hasHebrew = Boolean(he.back || he.notes || card.locales.he);
  const locales = hasHebrew ? { ...card.locales, he } : card.locales;
  return {
    wordFront: card.wordFront.trim(),
    wordBack: card.wordBack.trim(),
    notes: card.notes.trim() || null,
    ...(Object.keys(locales).length > 0 && { locales }),
    ...(card.audioUrl.trim() && { audioUrl: card.audioUrl.trim() }),
    sequence,
  };
}

/* ---------- 검사 ---------- */

/** 앱과 같은 기준(밑줄 2개 이상 = 빈칸 1개)으로 센다. */
export function countBlanks(prompt: string): number {
  return prompt.match(/_{2,}/g)?.length ?? 0;
}

export function itemProblem(item: ItemDraft, kind: PracticeKind): string | null {
  const answers = answerValues(item);
  if (!item.prompt.trim()) return '문제 내용이 비어 있습니다.';
  if (answers.length === 0) return '정답이 비어 있습니다.';
  if (kind === 'choose') {
    if (item.options.some((option) => !option.trim())) return '빈 선택지가 있습니다.';
    if (!item.options.includes(answers[0])) return '정답이 선택지에 없습니다.';
  }
  const blanks = countBlanks(item.prompt);
  if (kind === 'fill' && blanks > 1 && blanks !== answers.length) {
    return `빈칸 ${blanks}개와 정답 ${answers.length}개의 수가 다릅니다.`;
  }
  return null;
}

/** 저장을 막아야 하는 문제 목록 */
export function draftProblems(draft: SectionDraft): string[] {
  const problems: string[] = [];
  draft.cards.forEach((card, index) => {
    if (!card.wordFront.trim() || !card.wordBack.trim()) {
      problems.push(`${index + 1}번째 단어: 한국어와 영어 뜻을 입력해 주세요.`);
    }
  });
  listItems(draft).forEach(({ item, kind }) => {
    const problem = itemProblem(item, kind);
    if (problem) problems.push(`${item.prompt.trim().slice(0, 24) || '새 문항'}: ${problem}`);
  });
  draft.extraQuestions.forEach((question) => {
    if (!question.questionText.trim() || question.answers.some((answer) => !answer.trim())) {
      problems.push(`추가 문제 #${question.id}: 문제와 정답을 입력해 주세요.`);
    }
  });
  return problems;
}
