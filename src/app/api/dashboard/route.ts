import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  try {
    // 강사 목록
    const { data: instructors } = await supabase
      .from("instructors")
      .select("*")
      .order("name");

    // 영수증 전체
    const { data: receipts } = await supabase
      .from("receipts")
      .select("*, instructors(name)")
      .order("date");

    // 검증 결과
    const { data: verifications } = await supabase
      .from("verifications")
      .select("*, expense_items(*), receipts(*)");

    // 강사별 총 지출
    const byInstructor: Record<string, number> = {};
    // 카테고리별 지출
    const byCategory: Record<string, number> = {};
    // 월별 지출 (총합)
    const byMonth: Record<string, number> = {};
    // 월별 + 강사별 지출
    const byMonthInstructor: Record<string, Record<string, number>> = {};
    const instructorNames = new Set<string>();

    for (const r of receipts ?? []) {
      const name =
        (r.instructors as unknown as { name: string } | null)?.name ?? "미분류";
      byInstructor[name] = (byInstructor[name] ?? 0) + (r.amount ?? 0);
      instructorNames.add(name);

      const cat = r.sub_type ?? r.category ?? "기타";
      byCategory[cat] = (byCategory[cat] ?? 0) + (r.amount ?? 0);

      if (r.date) {
        const month = r.date.slice(0, 7);
        byMonth[month] = (byMonth[month] ?? 0) + (r.amount ?? 0);
        if (!byMonthInstructor[month]) byMonthInstructor[month] = {};
        byMonthInstructor[month][name] = (byMonthInstructor[month][name] ?? 0) + (r.amount ?? 0);
      }
    }

    // 검증 통계
    const verificationStats = {
      matched: 0,
      mismatched: 0,
      missing_receipt: 0,
      extra_receipt: 0,
    };
    for (const v of verifications ?? []) {
      const status = v.status as keyof typeof verificationStats;
      if (status in verificationStats) verificationStats[status]++;
    }

    return NextResponse.json({
      instructors: instructors ?? [],
      stats: {
        totalInstructors: instructors?.length ?? 0,
        totalReceipts: receipts?.length ?? 0,
        totalAmount: Object.values(byInstructor).reduce((a, b) => a + b, 0),
        byInstructor: Object.entries(byInstructor).map(([name, amount]) => ({
          name,
          amount,
        })),
        byCategory: Object.entries(byCategory).map(([name, amount]) => ({
          name,
          amount,
        })),
        byMonth: Object.entries(byMonth)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, amount]) => ({ month, amount, ...byMonthInstructor[month] })),
        instructorNames: Array.from(instructorNames),
        verification: verificationStats,
      },
    });
  } catch (error) {
    console.error("대시보드 데이터 조회 오류:", error);
    return NextResponse.json(
      { error: "데이터 조회 실패" },
      { status: 500 }
    );
  }
}
