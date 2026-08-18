'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { fetchUserInsights, type UserInsights as UserInsightsData } from '@/lib/insights-api';

function formatDate(value: string | null) {
  if (!value) return '학습 기록 없음';
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium' }).format(new Date(value));
}

function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes}분`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours}시간 ${remaining}분` : `${hours}시간`;
}

export default function UserInsights({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [data, setData] = useState<UserInsightsData | null>(null);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (search = '') => {
    setError('');
    setLoading(true);
    try {
      setData(await fetchUserInsights(search));
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        onUnauthorized();
        return;
      }
      setError(err instanceof Error ? err.message : '사용자 현황을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    load();
  }, [load]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const next = query.trim();
    setAppliedQuery(next);
    load(next);
  }

  function clearSearch() {
    setQuery('');
    setAppliedQuery('');
    load();
  }

  if (error && !data) return <p className="error-text dashboard-error">{error}</p>;
  if (!data) return <p className="empty-hint">사용자 현황을 불러오는 중...</p>;

  const { summary } = data;
  return (
    <section className="insights-page">
      <div className="insights-heading">
        <div>
          <h2>사용자 인사이트</h2>
          <p>누적 학습 데이터 기준 · 오답과 어려움 응답을 콘텐츠 개선 우선순위로 확인합니다.</p>
        </div>
        <button onClick={() => load(appliedQuery)} disabled={loading}>
          {loading ? '새로고침 중...' : '새로고침'}
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}

      <div className="metric-grid">
        <article className="metric-card">
          <span>전체 사용자</span>
          <strong>{summary.totalUsers.toLocaleString()}명</strong>
          <small>온보딩 완료 {summary.onboardedUsers.toLocaleString()}명</small>
        </article>
        <article className="metric-card">
          <span>최근 30일 가입</span>
          <strong>{summary.newUsersLast30Days.toLocaleString()}명</strong>
          <small>관리자 계정 제외</small>
        </article>
        <article className="metric-card">
          <span>최근 7일 학습</span>
          <strong>{summary.activeUsersLast7Days.toLocaleString()}명</strong>
          <small>1초 이상 학습한 사용자</small>
        </article>
        <article className="metric-card">
          <span>누적 학습 시간</span>
          <strong>{formatMinutes(summary.totalStudyMin)}</strong>
          <small>사용자 평균 {formatMinutes(summary.averageStudyMin)}</small>
        </article>
      </div>

      <div className="insight-columns">
        <article className="insight-panel">
          <div className="insight-panel-heading">
            <div>
              <h3>오답이 많은 문항</h3>
              <p>누적 오답 수 순위입니다.</p>
            </div>
          </div>
          {data.difficultQuestions.length === 0 ? (
            <p className="empty-hint">아직 집계된 오답 데이터가 없습니다.</p>
          ) : (
            <ol className="insight-list">
              {data.difficultQuestions.map((item) => (
                <li key={item.questionId}>
                  <div className="insight-item-title">{item.questionText}</div>
                  <div className="insight-path">
                    {item.section.lesson.course.title} · {item.section.lesson.title} · {item.section.title}
                  </div>
                  <div className="insight-stats">
                    <span>오답 {item.wrongAnswers}회</span>
                    <span>오답률 {item.errorRate}%</span>
                    <span>{item.affectedUsers}명 응답</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </article>

        <article className="insight-panel">
          <div className="insight-panel-heading">
            <div>
              <h3>어려움 표시가 많은 섹션</h3>
              <p>학습자가 ‘어려움’을 선택한 사용자 수 순위입니다.</p>
            </div>
          </div>
          {data.difficultSections.length === 0 ? (
            <p className="empty-hint">아직 어려움 응답 데이터가 없습니다.</p>
          ) : (
            <ol className="insight-list">
              {data.difficultSections.map((item) => (
                <li key={item.sectionId}>
                  <div className="insight-item-title">
                    <span className={`badge ${item.type}`}>{item.type}</span> {item.title}
                  </div>
                  <div className="insight-path">
                    {item.lesson.course.title} · {item.lesson.title}
                  </div>
                  <div className="insight-stats">
                    <span>어려움 {item.hardUsers}명</span>
                    <span>평균 체류 {formatMinutes(item.averageStayMin)}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </article>
      </div>

      <article className="users-panel">
        <div className="users-panel-heading">
          <div>
            <h3>사용자 목록</h3>
            <p>최근 가입 순 · 최대 100명</p>
          </div>
          <form className="user-search" onSubmit={submitSearch}>
            <input
              aria-label="사용자 검색"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="이름, 아이디, 이메일 검색"
            />
            <button type="submit">검색</button>
            {appliedQuery && <button type="button" onClick={clearSearch}>초기화</button>}
          </form>
        </div>
        {data.users.length === 0 ? (
          <p className="empty-hint">조건에 맞는 사용자가 없습니다.</p>
        ) : (
          <div className="users-table-wrap">
            <table className="users-table">
              <thead>
                <tr>
                  <th>사용자</th>
                  <th>가입일</th>
                  <th>최근 학습</th>
                  <th>학습 시간</th>
                  <th>연속 학습</th>
                  <th>완료 레슨</th>
                  <th>상태</th>
                </tr>
              </thead>
              <tbody>
                {data.users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.nickname}</strong>
                      <span className="user-meta">@{user.username} · {user.email}</span>
                    </td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>{formatDate(user.lastActiveAt)}</td>
                    <td>{formatMinutes(user.totalStudyMin)}</td>
                    <td>{user.currentStreak}일</td>
                    <td>{user.totalCompletedLessons}개</td>
                    <td>
                      <span className={`status-tag ${user.isOnboarded ? 'complete' : 'pending'}`}>
                        {user.isOnboarded ? '온보딩 완료' : '온보딩 전'}
                      </span>
                      {user.subscriptionTier === 'PREMIUM' && <span className="plan-tag">PREMIUM</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </section>
  );
}
