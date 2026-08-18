import { api } from './api';

export interface UserInsightSummary {
  totalUsers: number;
  onboardedUsers: number;
  newUsersLast30Days: number;
  activeUsersLast7Days: number;
  totalStudyMin: number;
  averageStudyMin: number;
}

export interface InsightUser {
  id: string;
  nickname: string;
  username: string;
  email: string;
  subscriptionTier: 'FREE' | 'PREMIUM';
  isOnboarded: boolean;
  createdAt: string;
  lastActiveAt: string | null;
  totalStudyMin: number;
  currentStreak: number;
  totalCompletedLessons: number;
}

interface ContentLocation {
  title: string;
  type: string;
  lesson: { title: string; course: { title: string } };
}

export interface DifficultQuestion {
  questionId: number;
  questionText: string;
  section: ContentLocation;
  wrongAnswers: number;
  attempts: number;
  affectedUsers: number;
  errorRate: number;
}

export interface DifficultSection {
  sectionId: number;
  title: string;
  type: string;
  lesson: { title: string; course: { title: string } };
  hardUsers: number;
  averageStayMin: number;
}

export interface UserInsights {
  summary: UserInsightSummary;
  users: InsightUser[];
  difficultQuestions: DifficultQuestion[];
  difficultSections: DifficultSection[];
}

export function fetchUserInsights(query?: string) {
  const suffix = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  return api<UserInsights>(`/admin/user-insights${suffix}`);
}
