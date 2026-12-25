import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";

interface ParsedItem {
  item_number: number;
  description: string;
  amount: number;
  notes: string | null;
}

function parseExpenseReport(buffer: Buffer): {
  items: ParsedItem[];
  totalAmount: number;
  authorName: string | null;
} {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];

  const items: ParsedItem[] = [];
  let totalAmount = 0;
  let authorName: string | null = null;

  // 지출결의서 양식: B열=품번, D열=내역, J열=금액, K열=비고
  // 데이터는 보통 11행부터 시작
  let autoNum = 0;
  for (let row = 11; row <= 50; row++) {
    const itemNumCell = sheet[`B${row}`];
    const descCell = sheet[`D${row}`];
    const amountCell = sheet[`J${row}`];
    const notesCell = sheet[`K${row}`];

    // "합     계" 행 감지 — 항목 추출보다 먼저 체크
    if (itemNumCell?.v && typeof itemNumCell.v === "string" && itemNumCell.v.includes("합")) {
      totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
      break;
    }

    // 내역과 금액이 있으면 항목으로 인식 (품번 없어도 OK)
    if (!descCell?.v || !amountCell?.v) continue;
    const amount = Number(amountCell.v);
    if (isNaN(amount) || amount <= 0) continue;

    autoNum++;
    const itemNum = typeof itemNumCell?.v === "number" ? itemNumCell.v : autoNum;

    items.push({
      item_number: itemNum,
      description: String(descCell.v).trim(),
      amount: Math.round(amount),
      notes: notesCell?.v ? String(notesCell.v).trim() : null,
    });
  }

  if (totalAmount === 0) {
    totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
  }

  // 작성자 추출
  for (let row = 30; row <= 50; row++) {
    const cell = sheet[`B${row}`];
    if (cell?.v && String(cell.v).includes("작성자")) {
      const match = String(cell.v).match(/작성자\s*[:：]\s*(.+?)\s*[(\(인)]/);
      if (match) authorName = match[1].trim();
      break;
    }
  }

  return { items, totalAmount, authorName };
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const instructorId = formData.get("instructorId") as string;
    const period = formData.get("period") as string | null;

    if (!file || !instructorId) {
      return NextResponse.json(
        { error: "file과 instructorId가 필요합니다" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const parsed = parseExpenseReport(buffer);

    // 지출결의서 레코드 생성
    const { data: report, error: reportError } = await supabase
      .from("expense_reports")
      .insert({
        instructor_id: instructorId,
        file_name: file.name,
        total_amount: parsed.totalAmount,
        report_date: period ? `${period}-01` : new Date().toISOString().split("T")[0],
      })
      .select()
      .single();

    if (reportError) throw reportError;

    // 각 항목 저장
    const itemsToInsert = parsed.items.map((item) => ({
      report_id: report.id,
      ...item,
    }));

    const { data: savedItems, error: itemsError } = await supabase
      .from("expense_items")
      .insert(itemsToInsert)
      .select();

    if (itemsError) throw itemsError;

    return NextResponse.json({
      report,
      items: savedItems,
      summary: {
        itemCount: parsed.items.length,
        totalAmount: parsed.totalAmount,
        authorName: parsed.authorName,
      },
    });
  } catch (error) {
    console.error("엑셀 파싱 오류:", error);
    return NextResponse.json(
      { error: `엑셀 파싱 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}` },
      { status: 500 }
    );
  }
}
