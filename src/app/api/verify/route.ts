import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { matchExpenseItemsWithReceipts } from "@/lib/matcher";

export async function POST(req: NextRequest) {
  try {
    const { reportId, instructorId } = await req.json();

    if (!reportId || !instructorId) {
      return NextResponse.json(
        { error: "reportId와 instructorId가 필요합니다" },
        { status: 400 }
      );
    }

    // 지출결의서 항목 조회
    const { data: items, error: itemsError } = await supabase
      .from("expense_items")
      .select("*")
      .eq("report_id", reportId)
      .order("item_number");

    if (itemsError) throw itemsError;

    // 해당 강사의 영수증 조회
    const { data: receipts, error: receiptsError } = await supabase
      .from("receipts")
      .select("*")
      .eq("instructor_id", instructorId);

    if (receiptsError) throw receiptsError;

    // 매칭 실행
    const { matches, extraReceipts } = matchExpenseItemsWithReceipts(
      items,
      receipts
    );

    // 기존 검증 결과 삭제 (재검증 시)
    const existingItemIds = items.map((i: { id: string }) => i.id);
    await supabase
      .from("verifications")
      .delete()
      .in("expense_item_id", existingItemIds);

    // 검증 결과 저장
    const verificationsToInsert = [
      ...matches.map((m) => ({
        expense_item_id: m.expenseItemId,
        receipt_id: m.receiptId,
        status: m.status,
        amount_match: m.amountMatch,
        date_match: m.dateMatch,
        amount_diff: m.amountDiff,
        notes: m.notes,
      })),
      ...extraReceipts.map((receiptId) => ({
        expense_item_id: null,
        receipt_id: receiptId,
        status: "extra_receipt" as const,
        amount_match: null,
        date_match: null,
        amount_diff: null,
        notes: "지출결의서에 없는 영수증",
      })),
    ];

    const { data: verifications, error: verifyError } = await supabase
      .from("verifications")
      .insert(verificationsToInsert)
      .select();

    if (verifyError) throw verifyError;

    const summary = {
      total: matches.length,
      matched: matches.filter((m) => m.status === "matched").length,
      mismatched: matches.filter((m) => m.status === "mismatched").length,
      missingReceipts: matches.filter((m) => m.status === "missing_receipt")
        .length,
      extraReceipts: extraReceipts.length,
    };

    return NextResponse.json({ verifications, summary });
  } catch (error) {
    console.error("검증 오류:", error);
    return NextResponse.json(
      { error: `검증 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}` },
      { status: 500 }
    );
  }
}
