export type SectionType = 'VOCAB' | 'GRAMMAR' | 'READING' | 'LISTENING' | 'QUIZ';

export const SECTION_TYPE_LABELS: Record<SectionType, string> = {
  VOCAB: 'Vocabulary',
  GRAMMAR: 'Grammar',
  READING: 'Reading',
  LISTENING: 'Listening',
  QUIZ: 'Quiz',
};

export interface SectionSummary {
  id: number;
  type: SectionType;
  title: string;
  totalPages: number;
  orderNum: number;
  counts: { cards: number; materials: number; questions: number };
}

export interface LessonSummary {
  id: number;
  title: string;
  subtitle: string | null;
  orderNum: number;
  sections: SectionSummary[];
}

export interface CourseSummary {
  id: number;
  title: string;
  description: string | null;
  orderNum: number;
  isActive: boolean;
  lessons: LessonSummary[];
}

export interface Overview {
  courses: CourseSummary[];
}

export interface Card {
  id: number;
  sectionId: number;
  wordFront: string;
  wordBack: string;
  notes: string | null;
  locales: unknown;
  audioUrl: string | null;
  sequence: number;
}

export interface Material {
  id: number;
  sectionId: number;
  type: string;
  sequence: number;
  isExtra: boolean;
  contentText: unknown;
}

export interface Question {
  id: number;
  sectionId: number;
  type: string;
  questionText: string;
  options: unknown;
  answer: string;
  answers?: string[];
  explanation: string | null;
}

export interface SectionContents {
  section: {
    id: number;
    type: SectionType;
    title: string;
    totalPages: number;
    orderNum: number;
    lesson: { id: number; title: string; course: { id: number; title: string } };
  };
  cards: Card[];
  materials: Material[];
  questions: Question[];
}
