-- 강사 테이블
create table instructors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  bank_info text,
  created_at timestamptz default now()
);

-- 지출결의서 (엑셀 파일 단위)
create table expense_reports (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid references instructors(id) on delete cascade not null,
  file_name text not null,
  file_url text,
  total_amount integer,
  report_date date,
  created_at timestamptz default now()
);

-- 지출결의서 개별 항목
create table expense_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references expense_reports(id) on delete cascade not null,
  item_number integer not null,
  description text not null,
  amount integer not null,
  category text,
  notes text,
  created_at timestamptz default now()
);

-- 영수증
create table receipts (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid references instructors(id) on delete cascade not null,
  file_name text not null,
  file_url text,
  file_type text,
  ocr_raw jsonb,
  amount integer,
  date date,
  category text,
  sub_type text,
  vendor text,
  route text,
  detail text,
  created_at timestamptz default now()
);

-- 검증 결과
create table verifications (
  id uuid primary key default gen_random_uuid(),
  expense_item_id uuid references expense_items(id) on delete cascade,
  receipt_id uuid references receipts(id) on delete set null,
  status text not null check (status in ('matched', 'mismatched', 'missing_receipt', 'extra_receipt')),
  amount_match boolean,
  date_match boolean,
  amount_diff integer,
  notes text,
  created_at timestamptz default now()
);

-- 인덱스
create index idx_expense_reports_instructor on expense_reports(instructor_id);
create index idx_expense_items_report on expense_items(report_id);
create index idx_receipts_instructor on receipts(instructor_id);
create index idx_verifications_status on verifications(status);

-- Storage 버킷 (Supabase Dashboard에서 생성하거나 아래 RPC 사용)
-- insert into storage.buckets (id, name, public) values ('receipts', 'receipts', true);
