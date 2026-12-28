'use client';

const PREVIEW_URL = process.env.NEXT_PUBLIC_APP_PREVIEW_URL ?? '';

/** 학습자 앱을 그대로 띄운다. version이 바뀌면 다시 불러와서 저장한 내용을 보여 준다. */
export default function AppPreview({ version }: { version: number }) {
  return (
    <aside className="app-preview" aria-label="앱 미리보기">
      <div className="app-preview-phone">
        {PREVIEW_URL ? (
          <iframe key={version} src={PREVIEW_URL} title="DOJEON 앱 미리보기" />
        ) : (
          <p>
            <code>NEXT_PUBLIC_APP_PREVIEW_URL</code>에 앱 주소를 설정하면 여기에 학습자 화면이
            표시됩니다.
          </p>
        )}
      </div>
    </aside>
  );
}
