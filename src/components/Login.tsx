'use client';

import { useState } from 'react';
import { ApiError, setTokens } from '@/lib/api';

interface LoginData {
  accessToken: string;
  refreshToken: string;
}

export default function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/backend/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json();
      if (!res.ok || !body.isSuccess) {
        throw new ApiError(res.status, body?.message ?? '로그인에 실패했습니다.');
      }
      const data = body.data as LoginData;
      setTokens(data.accessToken, data.refreshToken);
      onLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-box" onSubmit={submit}>
        <h1>DOJEON 콘텐츠 관리</h1>
        <div className="field">
          <label>이메일</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </div>
        <div className="field">
          <label>비밀번호</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p className="error-text">{error}</p>}
        <button type="submit" className="primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? '로그인 중...' : '로그인'}
        </button>
        <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12, textAlign: 'center' }}>
          admin 권한 계정만 사용할 수 있습니다.
        </p>
      </form>
    </div>
  );
}
