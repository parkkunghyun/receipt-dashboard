import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const [instructorRes, reportsRes, receiptsRes, verificationsRes] =
    await Promise.all([
      supabase.from("instructors").select("*").eq("id", id).single(),
      supabase
        .from("expense_reports")
        .select("*, expense_items(*)")
        .eq("instructor_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("receipts")
        .select("*")
        .eq("instructor_id", id)
        .order("created_at", { ascending: false }),
      supabase.from("verifications").select("*"),
    ]);

  if (instructorRes.error) {
    return NextResponse.json(
      { error: "강사를 찾을 수 없습니다" },
      { status: 404 }
    );
  }

  const receipts = receiptsRes.data ?? [];
  const receiptIds = receipts.map((r) => r.id);
  const verifications = (verificationsRes.data ?? []).filter(
    (v) => receiptIds.includes(v.receipt_id)
  );

  return NextResponse.json({
    instructor: instructorRes.data,
    reports: reportsRes.data ?? [],
    receipts,
    verifications,
  });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data: receipts } = await supabase
    .from("receipts")
    .select("id")
    .eq("instructor_id", id);
  const receiptIds = (receipts ?? []).map((r) => r.id);

  if (receiptIds.length > 0) {
    await supabase.from("verifications").delete().in("receipt_id", receiptIds);
  }
  await supabase.from("receipts").delete().eq("instructor_id", id);

  const { data: reports } = await supabase
    .from("expense_reports")
    .select("id")
    .eq("instructor_id", id);
  const reportIds = (reports ?? []).map((r) => r.id);

  if (reportIds.length > 0) {
    await supabase.from("expense_items").delete().in("report_id", reportIds);
  }
  await supabase.from("expense_reports").delete().eq("instructor_id", id);

  const { error } = await supabase.from("instructors").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
