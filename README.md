# 영수증 검증 대시보드

코멘토 강사 경비 영수증을 OCR로 분석하고 지출결의서 엑셀과 자동 매칭/검증하는 풀스택 대시보드.

## 주요 기능

### 업로드 & 검증 (`/upload`)
- 강사명 입력 + 지출 기간(년월) 선택
- 지출결의서 엑셀(.xlsx) 파싱 — 품번, 내역, 금액, 비고 자동 추출
- 영수증 이미지(PNG/JPG) 및 PDF 업로드 — OpenAI gpt-4o Vision OCR
- 엑셀 항목과 영수증 금액 자동 매칭 및 검증 결과 표시
- 검증 완료 후 대시보드/강사 상세/새 업로드로 이동

### 대시보드 (`/`)
- 월별 지출 추이 (Recharts BarChart, 인터랙티브)
- 강사별 지출 현황 (그라데이션 프로그레스 바)
- 카테고리별 비율 (Recharts PieChart, 도넛)
- 검증 현황 카드 (일치/불일치/누락/추가)
- 총 지출, 총 영수증, 등록 강사 등 요약 통계

### 강사 관리 (`/instructors`)
- 등록된 강사 목록 및 검색
- 강사별 지출결의서, 영수증 상세 조회
- 영수증 개별/다중 선택 삭제
- 지출결의서 삭제 (cascade)
- 강사 삭제 (관련 데이터 모두 cascade)

## 기술 스택

| 구분 | 기술 |
|------|------|
| 프레임워크 | Next.js 16 (App Router) |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS v4 |
| DB | Supabase (PostgreSQL) |
| OCR | OpenAI gpt-4o Vision API |
| 차트 | Recharts |
| 파일 업로드 | react-dropzone |
| 아이콘 | lucide-react |

## 디자인

- 라이트/다크 모드 토글 (localStorage 저장)
- 글래스모피즘 UI (backdrop-blur, 반투명 카드)
- 액센트 컬러: Cyan (#06B6D4) + Violet (#8B5CF6) 그라데이션
- CSS custom properties 기반 테마 시스템

## DB 스키마 (Supabase)

```
instructors        강사 정보
expense_reports    지출결의서 (report_date에 기간 저장)
expense_items      결의서 항목 (품번, 내역, 금액)
receipts           영수증 (OCR 결과, 금액, 날짜, 카테고리 등)
verifications      검증 결과 (매칭, 불일치, 누락 등)
```

## 프로젝트 구조

```
src/
├── app/
│   ├── page.tsx                    대시보드
│   ├── upload/page.tsx             업로드 & 검증
│   ├── instructors/page.tsx        강사 관리
│   └── api/
│       ├── dashboard/route.ts      대시보드 통계 API
│       ├── ocr/route.ts            영수증 OCR API
│       ├── parse-excel/route.ts    엑셀 파싱 API
│       ├── verify/route.ts         자동 매칭 검증 API
│       ├── instructors/            강사 CRUD API
│       ├── receipts/               영수증 조회/삭제/이미지 API
│       └── reports/                지출결의서 삭제 API
├── components/
│   ├── Sidebar.tsx                 사이드바 네비게이션
│   ├── ThemeProvider.tsx           라이트/다크 테마 컨텍스트
│   └── Chart3D.tsx                 (미사용)
├── lib/
│   ├── supabase.ts                 Supabase 클라이언트
│   ├── openai.ts                   OpenAI OCR (이미지 + PDF)
│   ├── matcher.ts                  영수증-결의서 매칭 알고리즘
│   └── types.ts                    TypeScript 타입 정의
uploads/                            영수증 파일 로컬 저장 디렉토리
```

## 시작하기

### 1. 환경 변수 설정

`.env.local` 파일 생성:

```env
NEXT_PUBLIC_SUPABASE_URL=<Supabase 프로젝트 URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<Supabase anon key>
OPENAI_API_KEY=<OpenAI API key>
```

### 2. Supabase 테이블 생성

Supabase SQL Editor에서 아래 테이블을 생성:

```sql
create table instructors (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  created_at timestamptz default now()
);

create table expense_reports (
  id uuid default gen_random_uuid() primary key,
  instructor_id uuid references instructors(id) on delete cascade,
  file_name text,
  total_amount numeric,
  report_date date,
  created_at timestamptz default now()
);

create table expense_items (
  id uuid default gen_random_uuid() primary key,
  report_id uuid references expense_reports(id) on delete cascade,
  item_number int,
  description text,
  amount numeric,
  notes text,
  created_at timestamptz default now()
);

create table receipts (
  id uuid default gen_random_uuid() primary key,
  instructor_id uuid references instructors(id) on delete cascade,
  file_name text,
  file_url text,
  file_type text,
  ocr_raw jsonb,
  amount numeric,
  date text,
  category text,
  sub_type text,
  vendor text,
  route text,
  detail text,
  created_at timestamptz default now()
);

create table verifications (
  id uuid default gen_random_uuid() primary key,
  expense_item_id uuid references expense_items(id) on delete cascade,
  receipt_id uuid references receipts(id),
  status text,
  amount_match boolean,
  date_match boolean,
  amount_diff numeric,
  notes text,
  created_at timestamptz default now()
);
```

### 3. 실행

```bash
npm install
npm run dev
```

http://localhost:3000 에서 확인.

## OCR 지원 형식

- **이미지**: PNG, JPG, JPEG — OpenAI Chat Completions API (image_url)
- **PDF**: OpenAI Files API에 업로드 후 Responses API (input_file) 사용
- 택시 영수증: 운행 요금 + 부가서비스 요금 합산 처리
- OCR 날짜 추출 실패 시 업로드 기간의 15일로 대체

## 기간(Period) 처리

- 업로드 시 선택한 년월이 `expense_reports.report_date`에 `YYYY-MM-01` 형태로 저장
- OCR에서 날짜를 추출하지 못한 영수증은 `YYYY-MM-15`로 저장
- 대시보드 월별 차트는 영수증 날짜의 `YYYY-MM`으로 그룹핑
