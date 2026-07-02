import { api, ApiError } from './api';
import type { Card, Material, Overview, Question, SectionContents, SectionType } from './types';

interface DashboardCourse {
  courseId: number;
  title: string;
  description: string | null;
  orderNum: number;
  isActive: boolean;
  lessons: Array<{
    lessonId: number;
    title: string;
    subtitle: string | null;
    orderNum: number;
  }>;
}

interface LessonSectionsResponse {
  courseId: number;
  lessonId: number;
  title: string;
  subtitle: string | null;
  sections: Array<{
    sectionId: number;
    type: SectionType;
    title: string;
    totalPages: number;
    orderNum: number;
    hasContent: boolean;
  }>;
}

interface CardsResponse {
  sectionId: number;
  cards: Array<
    Card & { isScraped?: boolean; scrapId?: number | null }
  >;
}

interface MaterialsResponse {
  sectionId: number;
  courseId: number;
  lessonId: number;
  materials: Material[];
}

interface QuestionsResponse {
  sectionId: number;
  questions: Array<Omit<Question, 'answer'> & { answer?: string }>;
}

/** 운영 백엔드에 admin 조회 API가 없을 때 학습 API로 트리를 구성한다. */
async function fetchOverviewFromLearning(): Promise<Overview> {
  const dashboard = await api<{ courses: DashboardCourse[] }>('/courses/dashboard');

  const courses = await Promise.all(
    dashboard.courses.map(async (course) => {
      const lessons = await Promise.all(
        course.lessons.map(async (lesson) => {
          const detail = await api<LessonSectionsResponse>(
            `/lessons/${lesson.lessonId}/sections`,
          );
          return {
            id: lesson.lessonId,
            title: lesson.title,
            subtitle: lesson.subtitle,
            orderNum: lesson.orderNum,
            sections: detail.sections.map((section) => ({
              id: section.sectionId,
              type: section.type,
              title: section.title,
              totalPages: section.totalPages,
              orderNum: section.orderNum,
              counts: {
                cards: section.hasContent && section.type === 'VOCAB' ? 1 : 0,
                materials:
                  section.hasContent && section.type !== 'VOCAB' && section.type !== 'QUIZ'
                    ? 1
                    : 0,
                questions:
                  section.hasContent && (section.type === 'QUIZ' || section.type === 'LISTENING')
                    ? 1
                    : 0,
              },
            })),
          };
        }),
      );

      return {
        id: course.courseId,
        title: course.title,
        description: course.description,
        orderNum: course.orderNum,
        isActive: course.isActive,
        lessons,
      };
    }),
  );

  return { courses };
}

export async function fetchOverview(): Promise<Overview> {
  try {
    return await api<Overview>('/admin/overview');
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return fetchOverviewFromLearning();
    }
    throw err;
  }
}

export interface SectionContext {
  course: { id: number; title: string };
  lesson: { id: number; title: string };
  section: {
    id: number;
    type: SectionType;
    title: string;
    totalPages: number;
    orderNum: number;
  };
}

/** 운영 백엔드에 admin 상세 API가 없을 때 섹션 학습 API로 콘텐츠를 조회한다. */
async function fetchSectionContentsFromLearning(
  sectionId: number,
  context: SectionContext,
): Promise<SectionContents> {
  const [cardsRes, materialsRes, questionsRes] = await Promise.all([
    api<CardsResponse>(`/section/${sectionId}/card`).catch(() => ({
      sectionId,
      cards: [] as CardsResponse['cards'],
    })),
    api<MaterialsResponse>(`/section/${sectionId}/material`).catch(() => ({
      sectionId,
      courseId: context.course.id,
      lessonId: context.lesson.id,
      materials: [] as Material[],
    })),
    api<QuestionsResponse>(`/section/${sectionId}/question`).catch(() => ({
      sectionId,
      questions: [] as QuestionsResponse['questions'],
    })),
  ]);

  return {
    section: {
      id: context.section.id,
      type: context.section.type,
      title: context.section.title,
      totalPages: context.section.totalPages,
      orderNum: context.section.orderNum,
      lesson: {
        id: context.lesson.id,
        title: context.lesson.title,
        course: context.course,
      },
    },
    cards: cardsRes.cards.map(({ isScraped: _s, scrapId: _id, ...card }) => ({
      ...card,
      sectionId,
    })),
    materials: materialsRes.materials,
    questions: questionsRes.questions.map((q) => ({
      ...q,
      sectionId,
      answer: q.answer ?? '(백엔드 배포 후 표시)',
    })),
  };
}

export async function fetchSectionContents(
  sectionId: number,
  context?: SectionContext,
): Promise<SectionContents> {
  try {
    return await api<SectionContents>(`/admin/sections/${sectionId}/contents`);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404 && context) {
      return fetchSectionContentsFromLearning(sectionId, context);
    }
    throw err;
  }
}
