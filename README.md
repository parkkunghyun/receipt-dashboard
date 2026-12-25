# 영수증 검증 대시보드

코멘토 강사분들의 경비 영수증을 자동으로 분석하고, 지출결의서 엑셀과 맞는지 검증하는 대시보드입니다.

## 이런 걸 합니다

### 1. 영수증 업로드 & 자동 검증

강사명과 지출 기간(년월)을 선택하고, 지출결의서 엑셀과 영수증 파일을 올리면:

- 엑셀에서 항목별 내역과 금액을 자동으로 읽어옵니다
- 영수증 이미지(PNG/JPG)와 PDF를 AI(OpenAI Vision)로 읽어서 금액, 날짜, 업종, 판매자 등을 추출합니다
- 엑셀 항목과 영수증을 금액 기준으로 자동 매칭하여 일치/불일치/누락을 판별합니다
- 택시 영수증은 운행 요금 + 부가서비스 요금을 합산 처리합니다

### 2. 대시보드

- **월별 지출 현황**: 강사별로 색상이 구분된 막대 차트
- **강사별 지출**: 누가 얼마를 썼는지 한눈에 비교
- **카테고리별 비중**: KTX, 택시, 숙박, 시외버스 등 항목별 비율
- **검증 현황**: 일치/불일치/영수증 누락/추가 영수증 건수

### 3. 강사 관리

- 강사별로 올린 지출결의서와 영수증을 모아서 볼 수 있습니다
- 영수증을 선택해서 여러 건 한꺼번에 삭제할 수 있습니다
- 강사를 삭제하면 관련 데이터가 모두 삭제됩니다

## 사용 흐름

```
1. 강사명 입력 + 지출 기간(년월) 선택
2. 지출결의서 엑셀 업로드 → 자동 파싱
3. 영수증 파일 업로드 → AI OCR 분석
4. 자동 매칭 & 검증 실행
5. 결과 확인 → 대시보드에서 전체 현황 조회
```

## 시작하기

### 환경 변수

`.env.local` 파일에 아래 3개를 넣으면 됩니다:

```
NEXT_PUBLIC_SUPABASE_URL=Supabase 프로젝트 URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=Supabase anon key
OPENAI_API_KEY=OpenAI API key
```

### 실행

```bash
npm install
npm run dev
```

### 배포 (GCP Cloud Run)

```bash
gcloud run deploy receipt-dashboard \
  --source . \
  --region asia-northeast3 \
  --allow-unauthenticated \
  --set-env-vars "OPENAI_API_KEY=<키>" \
  --memory 1Gi
```

Supabase URL/Key는 Dockerfile에 빌드 타임 변수로 포함되어 있고, OpenAI 키만 Cloud Run 환경 변수로 전달합니다.

## 기술 스택

Next.js 16 + TypeScript + Tailwind CSS v4 + Supabase + OpenAI gpt-4o Vision + Recharts

라이트/다크 모드 지원, 글래스모피즘 UI.
