import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data: items } = await supabase
    .from("expense_items")
    .select("id")
    .eq("report_id", id);
  const itemIds = (items ?? []).map((i) => i.id);

  if (itemIds.length > 0) {
    await supabase.from("verifications").delete().in("expense_item_id", itemIds);
  }
  await supabase.from("expense_items").delete().eq("report_id", id);

  const { error } = await supabase.from("expense_reports").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
