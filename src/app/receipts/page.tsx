"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { FileText, Search, Image, X, ExternalLink } from "lucide-react";

interface ReceiptRow {
  id: string;
  file_name: string;
  file_url: string | null;
  file_type: string | null;
  amount: number | null;
  date: string | null;
  category: string | null;
  sub_type: string | null;
  vendor: string | null;
  route: string | null;
  detail: string | null;
  ocr_raw: Record<string, unknown> | null;
  created_at: string;
  instructors: { name: string } | null;
}

export default function ReceiptsPage() {
  const [receipts, setReceipts] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [selected, setSelected] = useState<ReceiptRow | null>(null);

  useEffect(() => {
    fetch("/api/receipts")
      .then((r) => r.json())
      .then(setReceipts)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = receipts.filter((r) => {
    const matchSearch =
      !search ||
      r.file_name.toLowerCase().includes(search.toLowerCase()) ||
      r.vendor?.toLowerCase().includes(search.toLowerCase()) ||
      r.route?.toLowerCase().includes(search.toLowerCase()) ||
      r.instructors?.name.includes(search);
    const matchType = filterType === "all" || r.sub_type === filterType;
    return matchSearch && matchType;
  });

  const types = [...new Set(receipts.map((r) => r.sub_type).filter(Boolean))];

  const categoryBadge = (cat: string | null) => {
    if (!cat) return null;
    const colors: Record<string, string> = {
      KTX: "bg-blue-500/20 text-blue-400",
      "시외버스": "bg-teal-500/20 text-teal-400",
      "택시": "bg-orange-500/20 text-orange-400",
      "숙박": "bg-purple-500/20 text-purple-400",
      "기타": "bg-slate-500/20 text-slate-600 dark:text-slate-300",
    };
    return (
      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${colors[cat] ?? colors["기타"]}`}>
        {cat}
      </span>
    );
  };

  const isPdf = (r: ReceiptRow) =>
    r.file_type === "application/pdf" || r.file_name.toLowerCase().endsWith(".pdf");

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-60 flex-1 p-8 grid-bg min-h-screen">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">영수증 목록</h2>
          <p className="text-sm text-slate-500 mt-1">업로드된 영수증을 검색하고 확인하세요</p>
        </div>

        {/* 필터 */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="파일명, 판매자, 경로, 강사명 검색"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-600 dark:text-slate-300 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-500/30 focus:border-cyan-500/40"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-cyan-500/30"
          >
            <option value="all">전체 유형</option>
            {types.map((t) => (
              <option key={t} value={t!}>{t}</option>
            ))}
          </select>
          <span className="text-sm text-slate-500 font-medium">{filtered.length}건</span>
        </div>

        {loading ? (
          <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 bg-slate-50 dark:bg-white/5 rounded-lg" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <FileText size={48} className="mx-auto mb-4" />
            <p>영수증이 없습니다.</p>
            <p className="text-sm mt-1">업로드 & 검증 페이지에서 영수증을 올려주세요.</p>
          </div>
        ) : (
          <div className="glass-table">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b white/5">
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider w-10"></th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider">강사</th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider">파일명</th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider">유형</th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider">날짜</th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider text-right">금액</th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider">판매자</th>
                  <th className="py-3.5 px-4 font-medium text-slate-500 text-xs uppercase tracking-wider">경로/상세</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelected(r)}
                    className="border-t white/5 hover:bg-slate-50 dark:bg-white/5 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 text-center">
                      <Image size={16} className="text-blue-400 mx-auto" />
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">{r.instructors?.name ?? "-"}</td>
                    <td className="py-3 px-4 text-xs text-slate-400 max-w-40 truncate">{r.file_name}</td>
                    <td className="py-3 px-4">{categoryBadge(r.sub_type)}</td>
                    <td className="py-3 px-4 text-xs text-slate-400">{r.date ?? "-"}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {r.amount?.toLocaleString()}원
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-400">{r.vendor ?? "-"}</td>
                    <td className="py-3 px-4 text-xs text-slate-400">
                      {r.route ?? r.detail ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="font-bold border-t white/5">
                <tr>
                  <td className="py-3 px-4 text-slate-400" colSpan={5}>합계</td>
                  <td className="py-3 px-4 text-right font-mono text-slate-800 dark:text-slate-200">
                    {filtered.reduce((s, r) => s + (r.amount ?? 0), 0).toLocaleString()}원
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </main>

      {/* 영수증 상세 모달 */}
      {selected && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="glass-card max-w-5xl w-full max-h-[90vh] flex overflow-hidden !rounded-2xl"
            style={{ boxShadow: "0 24px 80px rgba(0,0,0,0.15)" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 왼쪽: 이미지 */}
            <div className="flex-1 bg-slate-100 dark:bg-slate-900/50 flex items-center justify-center min-h-[400px] relative">
              {isPdf(selected) ? (
                <div className="text-center p-8">
                  <FileText size={64} className="mx-auto mb-4 text-slate-500" />
                  <p className="text-sm text-slate-400 mb-3">PDF 파일</p>
                  <a
                    href={`/api/receipts/${selected.id}/image`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
                  >
                    <ExternalLink size={14} />
                    PDF 열기
                  </a>
                </div>
              ) : (
                <img
                  src={`/api/receipts/${selected.id}/image`}
                  alt={selected.file_name}
                  className="max-w-full max-h-[85vh] object-contain"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                    (e.target as HTMLImageElement).parentElement!.innerHTML =
                      '<div class="text-center p-8"><p class="text-sm text-slate-500">이미지를 불러올 수 없습니다</p></div>';
                  }}
                />
              )}
            </div>

            {/* 오른쪽: 상세 정보 */}
            <div className="w-80 border-l border-slate-200 dark:border-white/10 p-6 overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">영수증 상세</h3>
                <button
                  onClick={() => setSelected(null)}
                  className="p-1 rounded-lg hover:bg-white/10 text-slate-400"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4">
                <DetailRow label="강사" value={selected.instructors?.name ?? "-"} />
                <DetailRow label="파일명" value={selected.file_name} small />
                <DetailRow label="유형" badge={categoryBadge(selected.sub_type)} />
                <DetailRow label="날짜" value={selected.date ?? "-"} />
                <DetailRow
                  label="금액"
                  value={`${selected.amount?.toLocaleString() ?? "-"}원`}
                  bold
                />
                <DetailRow label="판매자" value={selected.vendor ?? "-"} />
                <DetailRow label="경로" value={selected.route ?? "-"} />
                <DetailRow label="상세" value={selected.detail ?? "-"} />
                <DetailRow
                  label="등록일"
                  value={new Date(selected.created_at).toLocaleString("ko-KR")}
                  small
                />
              </div>

              <a
                href={`/api/receipts/${selected.id}/image`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 rounded-xl text-sm hover:bg-white/10 border border-slate-200 dark:border-white/10 transition-colors"
              >
                <ExternalLink size={14} />
                원본 파일 열기
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
  badge,
  bold,
  small,
}: {
  label: string;
  value?: string;
  badge?: React.ReactNode;
  bold?: boolean;
  small?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-slate-500 mb-0.5">{label}</p>
      {badge ?? (
        <p
          className={`${bold ? "text-lg font-bold" : "text-sm"} ${small ? "text-xs text-slate-400 break-all" : "text-slate-800 dark:text-slate-200"}`}
        >
          {value}
        </p>
      )}
    </div>
  );
}
