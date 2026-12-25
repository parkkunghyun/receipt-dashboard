"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import {
  Users,
  Plus,
  ArrowLeft,
  FileSpreadsheet,
  Image,
  CheckCircle2,
  XCircle,
  AlertCircle,
  X,
  Trash2,
} from "lucide-react";

interface Instructor {
  id: string;
  name: string;
  bank_info: string | null;
  created_at: string;
}

interface ExpenseItem {
  id: string;
  item_number: number;
  description: string;
  amount: number;
  notes: string | null;
}

interface ExpenseReport {
  id: string;
  file_name: string;
  total_amount: number;
  report_date: string;
  created_at: string;
  expense_items: ExpenseItem[];
}

interface Receipt {
  id: string;
  file_name: string;
  amount: number | null;
  date: string | null;
  category: string | null;
  sub_type: string | null;
  vendor: string | null;
  route: string | null;
  detail: string | null;
}

interface Verification {
  id: string;
  expense_item_id: string;
  receipt_id: string;
  status: string;
  amount_match: boolean;
  amount_diff: number;
  notes: string | null;
}

interface InstructorDetail {
  instructor: Instructor;
  reports: ExpenseReport[];
  receipts: Receipt[];
  verifications: Verification[];
}

export default function InstructorsPage() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<InstructorDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);
  const [selectedReceipts, setSelectedReceipts] = useState<Set<string>>(new Set());

  async function loadInstructors() {
    try {
      const res = await fetch("/api/instructors");
      const data = await res.json();
      setInstructors(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInstructors();
  }, []);

  async function handleAdd() {
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await fetch("/api/instructors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      setNewName("");
      await loadInstructors();
    } catch (err) {
      console.error(err);
    } finally {
      setAdding(false);
    }
  }

  async function openDetail(id: string) {
    setSelectedId(id);
    setDetailLoading(true);
    setSelectedReceipts(new Set());
    try {
      const res = await fetch(`/api/instructors/${id}`);
      const data = await res.json();
      setDetail(data);
    } catch (err) {
      console.error(err);
    } finally {
      setDetailLoading(false);
    }
  }

  async function deleteReceipt(receiptId: string) {
    if (!confirm("이 영수증을 삭제하시겠습니까?")) return;
    await fetch(`/api/receipts/${receiptId}`, { method: "DELETE" });
    if (selectedId) await openDetail(selectedId);
  }

  async function deleteReport(reportId: string) {
    if (!confirm("이 지출결의서와 하위 항목을 모두 삭제하시겠습니까?")) return;
    await fetch(`/api/reports/${reportId}`, { method: "DELETE" });
    if (selectedId) await openDetail(selectedId);
  }

  async function deleteInstructor(id: string) {
    if (!confirm("이 강사와 관련된 모든 데이터(영수증, 지출결의서)가 삭제됩니다. 계속하시겠습니까?")) return;
    await fetch(`/api/instructors/${id}`, { method: "DELETE" });
    setSelectedId(null);
    setDetail(null);
    await loadInstructors();
  }

  function toggleReceiptSelect(receiptId: string) {
    setSelectedReceipts((prev) => {
      const next = new Set(prev);
      if (next.has(receiptId)) next.delete(receiptId);
      else next.add(receiptId);
      return next;
    });
  }

  function toggleSelectAll() {
    if (!detail) return;
    if (selectedReceipts.size === detail.receipts.length) {
      setSelectedReceipts(new Set());
    } else {
      setSelectedReceipts(new Set(detail.receipts.map((r) => r.id)));
    }
  }

  async function deleteSelectedReceipts() {
    if (selectedReceipts.size === 0) return;
    if (!confirm(`선택한 영수증 ${selectedReceipts.size}건을 삭제하시겠습니까?`)) return;
    await Promise.all(
      Array.from(selectedReceipts).map((id) =>
        fetch(`/api/receipts/${id}`, { method: "DELETE" })
      )
    );
    setSelectedReceipts(new Set());
    if (selectedId) await openDetail(selectedId);
  }

  function getVerificationForReceipt(receiptId: string) {
    return detail?.verifications.find((v) => v.receipt_id === receiptId);
  }

  function getMatchedItem(expenseItemId: string) {
    for (const report of detail?.reports ?? []) {
      const item = report.expense_items.find((i) => i.id === expenseItemId);
      if (item) return item;
    }
    return null;
  }

  const statusBadge = (status: string) => {
    const map: Record<string, { icon: React.ReactNode; label: string; cls: string }> = {
      matched: {
        icon: <CheckCircle2 size={14} />,
        label: "일치",
        cls: "bg-emerald-500/20 text-emerald-400",
      },
      mismatched: {
        icon: <XCircle size={14} />,
        label: "불일치",
        cls: "bg-red-500/20 text-red-400",
      },
      extra_receipt: {
        icon: <AlertCircle size={14} />,
        label: "미매칭",
        cls: "bg-yellow-500/20 text-yellow-400",
      },
    };
    const s = map[status] ?? map["extra_receipt"];
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${s.cls}`}>
        {s.icon} {s.label}
      </span>
    );
  };

  const categoryBadge = (cat: string | null) => {
    if (!cat) return null;
    const colors: Record<string, string> = {
      KTX: "bg-blue-500/20 text-blue-400",
      시외버스: "bg-teal-500/20 text-teal-400",
      택시: "bg-orange-500/20 text-orange-400",
      숙박: "bg-purple-500/20 text-purple-400",
      기타: "bg-slate-100 dark:bg-slate-800/50 text-slate-800 dark:text-slate-200",
    };
    return (
      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${colors[cat] ?? colors["기타"]}`}>
        {cat}
      </span>
    );
  };

  // 상세 화면
  if (selectedId && detail) {
    const inst = detail.instructor;
    const totalReceipts = detail.receipts.length;
    const totalReceiptAmount = detail.receipts.reduce((s, r) => s + (r.amount ?? 0), 0);
    const matchedCount = detail.verifications.filter((v) => v.status === "matched").length;

    return (
      <div className="flex">
        <Sidebar />
        <main className="ml-60 flex-1 p-8">
          {/* 헤더 */}
          <button
            onClick={() => { setSelectedId(null); setDetail(null); }}
            className="flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 mb-4"
          >
            <ArrowLeft size={16} /> 강사 목록으로
          </button>

          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-2xl flex items-center justify-center font-bold text-2xl shadow-lg shadow-blue-500/20">
                {inst.name[0]}
              </div>
              <div>
                <h2 className="text-2xl font-bold">{inst.name}</h2>
                <p className="text-sm text-slate-500">
                  등록일: {new Date(inst.created_at).toLocaleDateString("ko-KR")}
                </p>
              </div>
            </div>
            <button
              onClick={() => deleteInstructor(inst.id)}
              className="px-3 py-2 text-sm text-red-400 border border-red-500/30 rounded-xl hover:bg-red-500/10 flex items-center gap-1.5 transition-colors"
            >
              <Trash2 size={14} />
              강사 삭제
            </button>
          </div>

          {/* 요약 카드 */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <SummaryCard label="지출결의서" value={`${detail.reports.length}건`} color="blue" />
            <SummaryCard label="영수증" value={`${totalReceipts}건`} color="indigo" />
            <SummaryCard label="총 금액" value={`${totalReceiptAmount.toLocaleString()}원`} color="green" />
            <SummaryCard
              label="검증 일치"
              value={`${matchedCount}/${totalReceipts}`}
              color={matchedCount === totalReceipts && totalReceipts > 0 ? "green" : "yellow"}
            />
          </div>

          {/* 지출결의서 (엑셀) */}
          {detail.reports.length > 0 && (
            <section className="mb-8">
              <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                <FileSpreadsheet size={20} className="text-green-600" />
                지출결의서
              </h3>
              {detail.reports.map((report) => (
                <div key={report.id} className="glass-table mb-4">
                  <div className="px-5 py-3 bg-emerald-500/10 border-b white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet size={16} className="text-green-600" />
                      <span className="text-sm font-medium">{report.file_name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-emerald-400">
                        합계: {report.total_amount.toLocaleString()}원
                      </span>
                      <button
                        onClick={() => deleteReport(report.id)}
                        className="p-1.5 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded"
                        title="지출결의서 삭제"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-white/5">
                      <tr className="text-left">
                        <th className="py-2 px-4 font-medium text-slate-400 w-12">#</th>
                        <th className="py-2 px-4 font-medium text-slate-400">내역</th>
                        <th className="py-2 px-4 font-medium text-slate-400 text-right">금액</th>
                        <th className="py-2 px-4 font-medium text-slate-400">비고</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.expense_items
                        .sort((a, b) => a.item_number - b.item_number)
                        .map((item) => (
                          <tr key={item.id} className="border-t white/5">
                            <td className="py-2 px-4 text-slate-500">{item.item_number}</td>
                            <td className="py-2 px-4">{item.description}</td>
                            <td className="py-2 px-4 text-right font-mono font-bold">
                              {item.amount.toLocaleString()}원
                            </td>
                            <td className="py-2 px-4 text-xs text-slate-400">{item.notes ?? "-"}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </section>
          )}

          {/* 영수증 목록 */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Image size={20} className="text-blue-600" />
                영수증 ({totalReceipts}건)
              </h3>
              {totalReceipts > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleSelectAll}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
                  >
                    {selectedReceipts.size === totalReceipts ? "선택 해제" : "전체 선택"}
                  </button>
                  {selectedReceipts.size > 0 && (
                    <button
                      onClick={deleteSelectedReceipts}
                      className="px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-lg hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors flex items-center gap-1"
                    >
                      <Trash2 size={12} />
                      {selectedReceipts.size}건 삭제
                    </button>
                  )}
                </div>
              )}
            </div>
            {totalReceipts === 0 ? (
              <p className="text-sm text-slate-500">업로드된 영수증이 없습니다.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {detail.receipts.map((r) => {
                  const verif = getVerificationForReceipt(r.id);
                  const matchedItem = verif ? getMatchedItem(verif.expense_item_id) : null;
                  return (
                    <div
                      key={r.id}
                      className={`glass-card glass-card-hover overflow-hidden relative group ${selectedReceipts.has(r.id) ? "ring-2 ring-cyan-500/50" : ""}`}
                    >
                      {/* 체크박스 */}
                      <div
                        className="absolute top-2 left-2 z-10"
                        onClick={(e) => { e.stopPropagation(); toggleReceiptSelect(r.id); }}
                      >
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center cursor-pointer transition-colors ${
                          selectedReceipts.has(r.id)
                            ? "bg-cyan-500 border-cyan-500 text-white"
                            : "border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/80 opacity-0 group-hover:opacity-100"
                        }`}>
                          {selectedReceipts.has(r.id) && <CheckCircle2 size={12} />}
                        </div>
                      </div>
                      {/* 삭제 버튼 */}
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteReceipt(r.id); }}
                        className="absolute top-2 right-2 z-10 w-7 h-7 bg-white/90 dark:bg-slate-700/90 rounded-full shadow flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="영수증 삭제"
                      >
                        <Trash2 size={13} />
                      </button>
                      {/* 썸네일 */}
                      <div
                        className="h-40 bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center overflow-hidden cursor-pointer"
                        onClick={() => setPreviewReceiptId(r.id)}
                      >
                        <img
                          src={`/api/receipts/${r.id}/image`}
                          alt={r.file_name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const el = e.target as HTMLImageElement;
                            el.style.display = "none";
                            el.parentElement!.innerHTML =
                              '<div class="flex flex-col items-center text-slate-500"><svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>';
                          }}
                        />
                      </div>
                      {/* 정보 */}
                      <div className="p-3 cursor-pointer" onClick={() => setPreviewReceiptId(r.id)}>
                        <div className="flex items-center justify-between mb-1">
                          {categoryBadge(r.sub_type)}
                          {verif && statusBadge(verif.status)}
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-1">{r.file_name}</p>
                        <p className="text-base font-bold mt-1">
                          {r.amount?.toLocaleString() ?? "-"}원
                        </p>
                        <p className="text-xs text-slate-500">{r.date ?? "-"}</p>
                        {matchedItem && (
                          <p className="text-xs text-green-600 mt-1 truncate">
                            ↔ {matchedItem.description}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </main>

        {/* 이미지 프리뷰 모달 */}
        {previewReceiptId && (
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setPreviewReceiptId(null)}
          >
            <div
              className="relative max-w-4xl max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => setPreviewReceiptId(null)}
                className="absolute -top-3 -right-3 w-8 h-8 bg-slate-200 dark:bg-slate-700 rounded-full shadow-lg flex items-center justify-center hover:bg-slate-300 dark:hover:bg-slate-600 z-10 text-slate-600 dark:text-slate-300"
              >
                <X size={18} />
              </button>
              <img
                src={`/api/receipts/${previewReceiptId}/image`}
                alt="영수증"
                className="max-w-full max-h-[85vh] rounded-lg shadow-2xl object-contain bg-white dark:bg-slate-900"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // 로딩 중 상세
  if (selectedId && detailLoading) {
    return (
      <div className="flex">
        <Sidebar />
        <main className="ml-60 flex-1 p-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 w-32 bg-slate-50 dark:bg-white/5 rounded" />
            <div className="h-16 bg-slate-50 dark:bg-white/5 rounded-xl" />
            <div className="grid grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 bg-slate-50 dark:bg-white/5 rounded-xl" />
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // 목록 화면
  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-60 flex-1 p-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">강사 관리</h2>
          <p className="text-sm text-slate-500 mt-1">강사를 등록하고 경비 내역을 관리하세요</p>
        </div>

        {/* 강사 추가 */}
        <div className="glass-card p-6 mb-6 max-w-md">
          <h3 className="text-[15px] font-bold text-slate-800 dark:text-slate-200 mb-3">강사 추가</h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="강사명"
              className="flex-1 px-3 py-2.5 bg-slate-50 dark:bg-white/5 backdrop-blur border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 focus:border-cyan-400/30"
              onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            />
            <button
              onClick={handleAdd}
              disabled={adding || !newName.trim()}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl text-sm font-medium hover:shadow-lg hover:shadow-blue-500/25 disabled:opacity-50 flex items-center gap-1 transition-all"
            >
              <Plus size={16} />
              추가
            </button>
          </div>
        </div>

        {/* 강사 목록 */}
        {loading ? (
          <div className="animate-pulse space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-50 dark:bg-white/5 rounded-lg" />
            ))}
          </div>
        ) : instructors.length === 0 ? (
          <div className="text-center py-16 text-slate-500">
            <Users size={48} className="mx-auto mb-4" />
            <p>등록된 강사가 없습니다.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {instructors.map((inst) => (
              <div
                key={inst.id}
                onClick={() => openDetail(inst.id)}
                className="glass-card glass-card-hover p-5 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-xl flex items-center justify-center font-bold text-lg shadow-lg shadow-blue-500/20">
                    {inst.name[0]}
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{inst.name}</p>
                    <p className="text-xs text-slate-500">
                      등록일: {new Date(inst.created_at).toLocaleDateString("ko-KR")}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  const gradient: Record<string, string> = {
    blue: "from-blue-500 to-blue-600",
    indigo: "from-indigo-500 to-purple-600",
    green: "from-emerald-500 to-teal-600",
    yellow: "from-amber-500 to-orange-500",
  };
  return (
    <div className="glass-card p-4">
      <div className={`w-8 h-1.5 rounded-full bg-gradient-to-r ${gradient[color] ?? gradient.blue} mb-2`} />
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
    </div>
  );
}
