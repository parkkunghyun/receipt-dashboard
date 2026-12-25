export interface Instructor {
  id: string;
  name: string;
  bank_info: string | null;
  created_at: string;
}

export interface ExpenseReport {
  id: string;
  instructor_id: string;
  file_name: string;
  file_url: string | null;
  total_amount: number | null;
  report_date: string | null;
  created_at: string;
}

export interface ExpenseItem {
  id: string;
  report_id: string;
  item_number: number;
  description: string;
  amount: number;
  category: string | null;
  notes: string | null;
  created_at: string;
}

export interface Receipt {
  id: string;
  instructor_id: string;
  file_name: string;
  file_url: string | null;
  file_type: string | null;
  ocr_raw: Record<string, unknown> | null;
  amount: number | null;
  date: string | null;
  category: string | null;
  sub_type: string | null;
  vendor: string | null;
  route: string | null;
  detail: string | null;
  created_at: string;
}

export interface Verification {
  id: string;
  expense_item_id: string | null;
  receipt_id: string | null;
  status: "matched" | "mismatched" | "missing_receipt" | "extra_receipt";
  amount_match: boolean | null;
  date_match: boolean | null;
  amount_diff: number | null;
  notes: string | null;
  created_at: string;
}

export interface UploadSession {
  instructor: Instructor;
  expenseReport: ExpenseReport;
  expenseItems: ExpenseItem[];
  receipts: Receipt[];
  verifications: Verification[];
}
