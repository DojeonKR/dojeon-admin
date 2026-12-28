# DOJEON 콘텐츠 관리 대시보드

DOJEON 학습 콘텐츠(코스 → 레슨 → 섹션 → 카드/자료/문제)를 업로드·수정·삭제할 수 있는 내부용 관리 대시보드입니다. `dojeon-back`의 `/admin/*` API를 사용합니다.

## 주요 기능

- **로그인**: `role=admin` 계정의 이메일/비밀번호로 로그인 (JWT, 토큰 만료 시 자동 재발급)
- **수업 편집**: 레슨을 골라 단어·문법·연습·읽기·듣기를 한 화면에서 수정하고 저장. 학습 자료와 문제 테이블에 함께 저장된 문항을 동시에 갱신해서 앱에 바로 반영
- **콘텐츠 트리**: 왼쪽 패널에서 코스 → 레슨 → 섹션(Vocabulary / Grammar / Reading / Listening / Quiz) 구조와 콘텐츠 개수 확인
- **사용자 인사이트**: 가입·활성·학습 시간 현황, 사용자 목록, 오답이 많은 문항과 어려움 표시가 많은 섹션을 한 화면에서 확인
- **상세 확인**: 섹션을 클릭하면 오른쪽 패널에 단어 카드·학습 자료·문제의 세부 내용(정답 포함) 표시
- **업로드**: 코스/레슨/섹션 생성 후, 해당 섹션에 카드·자료·문제 추가
- **수정/삭제**: 모든 항목에 수정·삭제 버튼 제공 (상위 항목 삭제 시 하위 데이터도 함께 삭제됨)

## 로컬 실행

```bash
npm install
npm run dev
```

- 대시보드: http://localhost:3001
- 백엔드(`dojeon-back`)가 http://localhost:3000 에서 실행 중이어야 합니다.
- 다른 주소의 백엔드를 쓰려면 `API_URL` 환경 변수를 설정하세요.

## Vercel 배포

1. 이 폴더(`dojeon-admin`)를 별도 GitHub 저장소로 푸시하거나, 모노레포라면 Vercel 프로젝트의 Root Directory를 `dojeon-admin`으로 지정합니다.
2. Vercel 프로젝트 환경 변수에 다음을 추가합니다.

   | 이름 | 값 |
   |------|-----|
   | `API_URL` | 배포된 백엔드 주소 (예: `https://api.dojeonkr.com`) |
   | `NEXT_PUBLIC_APP_PREVIEW_URL` | (선택) 수업 편집 화면의 미리보기에 띄울 학습자 앱 주소 |

3. 배포하면 끝입니다. 브라우저 → Vercel(`/backend/*` 프록시) → 백엔드로 요청이 전달되므로 백엔드 CORS 설정을 바꿀 필요가 없습니다.

## 관리자 계정 만들기

일반 계정으로 가입한 뒤 DB에서 해당 유저의 `role`을 `admin`으로 바꿉니다.

```sql
UPDATE users SET role = 'admin' WHERE email = '관리자이메일@example.com';
```

## 구조

```
src/
  app/            # Next.js App Router (로그인/대시보드 진입점)
  components/
    Dashboard.tsx # 코스 트리 + 섹션 선택
    LessonEditor.tsx # 수업 편집 (레슨 목록 + 섹션 편집 + 저장)
    lesson-fields.tsx # 수업 편집 입력 컴포넌트
    AppPreview.tsx # 학습자 앱 미리보기
    SectionDetail.tsx # 섹션 콘텐츠 상세 + 카드/자료/문제 CRUD
    forms.tsx     # 생성·수정 폼 모음
    Login.tsx
  lib/
    api.ts        # 백엔드 API 클라이언트 (JWT 자동 재발급)
    lesson-draft.ts # 수업 편집 초안 모델·변환·검사
    lesson-save.ts # 초안 저장 (변경된 항목만 요청)
    types.ts
```
