"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import Sidebar from "@/components/Sidebar";
import {
  Upload,
  FileSpreadsheet,
  ImageIcon,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Trash2,
  Eye,
  X,
  FileText,
  Link2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface OcrResult {
  date: string | null;
  amount: number | null;
  category: string;
  sub_type: string;
  vendor: string;
  route: string | null;
  detail: string | null;
}

interface ReceiptFile {
  file: File;
  preview: string | null;
  status: "pending" | "processing" | "done" | "error";
  ocr?: OcrResult;
  error?: string;
  receiptId?: string;
}

interface ExcelItem {
  id: string;
  item_number: number;
  description: string;
  amount: number;
  notes: string | null;
}

interface VerificationResult {
  expense_item_id: string;
  receipt_id: string | null;
  status: string;
  amount_match: boolean;
  date_match: boolean;
  amount_diff: number;
  notes: string;
}

interface VerifySummary {
  total: number;
  matched: number;
  mismatched: number;
  missingReceipts: number;
  extraReceipts: number;
}

export default function UploadPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [instructorName, setInstructorName] = useState("");
  const [instructorId, setInstructorId] = useState<string | null>(null);
  const [period, setPeriod] = useState("");

  useEffect(() => {
    const now = new Date();
    setPeriod(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  }, []);

  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelItems, setExcelItems] = useState<ExcelItem[]>([]);
  const [excelParsing, setExcelParsing] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const [excelSummary, setExcelSummary] = useState<{
    itemCount: number;
    totalAmount: number;
    authorName: string | null;
  } | null>(null);

  const [receiptFiles, setReceiptFiles] = useState<ReceiptFile[]>([]);
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [verifying, setVerifying] = useState(false);
  const [verifications, setVerifications] = useState<VerificationResult[]>([]);
  const [verifySummary, setVerifySummary] = useState<VerifySummary | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const receiptFilesRef = useRef(receiptFiles);
  receiptFilesRef.current = receiptFiles;
  useEffect(() => {
    return () => {
      receiptFilesRef.current.forEach((rf) => {
        if (rf.preview) URL.revokeObjectURL(rf.preview);
      });
    };
  }, []);

  async function handleInstructorSubmit() {
    if (!instructorName.trim()) return;
    const res = await fetch("/api/instructors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: instructorName.trim() }),
    });
    const data = await res.json();
    setInstructorId(data.id);
    setStep(2);
  }

  const onExcelDrop = useCallback((files: File[]) => {
    if (files[0]) setExcelFile(files[0]);
  }, []);

  const excelDropzone = useDropzone({
    onDrop: onExcelDrop,
    accept: {
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "application/vnd.ms-excel": [".xls"],
    },
    maxFiles: 1,
  });

  async function handleExcelUpload() {
    if (!excelFile || !instructorId) return;
    setExcelParsing(true);
    try {
      const formData = new FormData();
      formData.append("file", excelFile);
      formData.append("instructorId", instructorId);
      formData.append("period", period);
      const res = await fetch("/api/parse-excel", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setExcelItems(data.items);
      setReportId(data.report.id);
      setExcelSummary(data.summary);
    } catch (err) {
      alert(`엑셀 파싱 실패: ${err instanceof Error ? err.message : "알 수 없는 오류"}`);
    } finally {
      setExcelParsing(false);
    }
  }

  const onReceiptDrop = useCallback((files: File[]) => {
    const newFiles = files.map((file) => ({
      file,
      preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
      status: "pending" as const,
    }));
    setReceiptFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const receiptDropzone = useDropzone({
    onDrop: onReceiptDrop,
    accept: { "image/*": [".png", ".jpg", ".jpeg"], "application/pdf": [".pdf"] },
  });

  function removeReceipt(index: number) {
    setReceiptFiles((prev) => {
      const removed = prev[index];
      if (removed.preview) URL.revokeObjectURL(removed.preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleOcrAll() {
    if (!instructorId) return;
    setOcrProcessing(true);
    for (let i = 0; i < receiptFiles.length; i++) {
      if (receiptFiles[i].status !== "pending") continue;
      setReceiptFiles((prev) =>
        prev.map((r, idx) => (idx === i ? { ...r, status: "processing" as const } : r))
      );
      try {
        const formData = new FormData();
        formData.append("file", receiptFiles[i].file);
        formData.append("instructorId", instructorId);
        formData.append("period", period);
        const res = await fetch("/api/ocr", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setReceiptFiles((prev) =>
          prev.map((r, idx) =>
            idx === i ? { ...r, status: "done" as const, ocr: data.ocr, receiptId: data.receipt.id } : r
          )
        );
      } catch (err) {
        setReceiptFiles((prev) =>
          prev.map((r, idx) =>
            idx === i
              ? { ...r, status: "error" as const, error: err instanceof Error ? err.message : "OCR 실패" }
              : r
          )
        );
      }
    }
    setOcrProcessing(false);
    setStep(3);
  }

  async function handleVerify() {
    if (!reportId || !instructorId) return;
    setVerifying(true);
    try {
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, instructorId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setVerifications(data.verifications);
      setVerifySummary(data.summary);
    } catch (err) {
      alert(`검증 실패: ${err instanceof Error ? err.message : "알 수 없는 오류"}`);
    } finally {
      setVerifying(false);
    }
  }

  function getReceiptForVerification(receiptId: string | null) {
    if (!receiptId) return null;
    return receiptFiles.find((rf) => rf.receiptId === receiptId) ?? null;
  }

  function toggleExpand(itemId: string) {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }

  function resetAll() {
    receiptFiles.forEach((rf) => {
      if (rf.preview) URL.revokeObjectURL(rf.preview);
    });
    setStep(1);
    setInstructorName("");
    setInstructorId(null);
    setExcelFile(null);
    setExcelItems([]);
    setExcelParsing(false);
    setReportId(null);
    setExcelSummary(null);
    setReceiptFiles([]);
    setOcrProcessing(false);
    setPreviewImage(null);
    setVerifying(false);
    setVerifications([]);
    setVerifySummary(null);
    setExpandedItems(new Set());
    const now = new Date();
    setPeriod(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  }

  const categoryBadge = (cat: string) => {
    const colors: Record<string, string> = {
      KTX: "bg-blue-500/20 text-blue-600 dark:text-blue-400",
      "시외버스": "bg-teal-500/20 text-teal-600 dark:text-teal-400",
      "택시": "bg-orange-500/20 text-orange-600 dark:text-orange-400",
      "숙박": "bg-purple-500/20 text-purple-600 dark:text-purple-400",
      "교통": "bg-blue-500/20 text-blue-600 dark:text-blue-400",
      "기타": "bg-slate-500/20 text-slate-600 dark:text-slate-400",
    };
    return (
      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${colors[cat] ?? colors["기타"]}`}>
        {cat}
      </span>
    );
  };

  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-60 flex-1 p-8">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-6">영수증 업로드 & 검증</h2>

        {/* 단계 표시 */}
        <div className="flex items-center gap-4 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  step >= s ? "bg-gradient-to-r from-cyan-500 to-violet-500 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-500"
                }`}
              >
                {step > s ? <CheckCircle2 size={16} /> : s}
              </div>
              <span className={`text-sm ${step >= s ? "text-slate-900 dark:text-slate-100 font-medium" : "text-slate-400 dark:text-slate-500"}`}>
                {s === 1 ? "강사 선택" : s === 2 ? "파일 업로드" : "검증 결과"}
              </span>
              {s < 3 && <div className="w-12 h-px bg-slate-300 dark:bg-slate-700 mx-2" />}
            </div>
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="glass-card p-6 max-w-md">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">강사 & 기간 선택</h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">강사명</label>
                <input
                  type="text"
                  value={instructorName}
                  onChange={(e) => setInstructorName(e.target.value)}
                  placeholder="강사명을 입력하세요"
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 focus:border-cyan-400/30"
                  onKeyDown={(e) => e.key === "Enter" && handleInstructorSubmit()}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1 block">지출 기간 (년월)</label>
                <input
                  type="month"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 focus:border-cyan-400/30"
                />
              </div>
            </div>
            <button
              onClick={handleInstructorSubmit}
              disabled={!instructorName.trim()}
              className="mt-4 w-full px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 transition-all"
            >
              다음
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-2 text-sm text-cyan-600 dark:text-cyan-400 flex items-center justify-between">
              <span>강사: <span className="font-bold text-cyan-700 dark:text-cyan-300">{instructorName}</span> · 기간: <span className="font-bold text-cyan-700 dark:text-cyan-300">{period}</span></span>
              <button onClick={resetAll} className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 underline">다른 강사 선택</button>
            </div>

            {/* 엑셀 + 영수증을 나란히 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 지출결의서 엑셀 */}
              <div className="glass-card p-5">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
                  <FileSpreadsheet size={18} className="text-emerald-500 dark:text-emerald-400" />
                  지출결의서 엑셀
                  {excelItems.length > 0 && <CheckCircle2 size={14} className="text-emerald-500" />}
                </h3>
                {!excelItems.length ? (
                  <>
                    <div
                      {...excelDropzone.getRootProps()}
                      className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                        excelDropzone.isDragActive
                          ? "border-emerald-400 bg-emerald-500/10"
                          : "border-slate-300 dark:border-white/10 hover:border-emerald-400/50"
                      }`}
                    >
                      <input {...excelDropzone.getInputProps()} />
                      {excelFile ? (
                        <div className="flex items-center justify-center gap-2">
                          <FileSpreadsheet size={18} className="text-emerald-500 dark:text-emerald-400" />
                          <span className="font-medium text-sm text-slate-800 dark:text-slate-200">{excelFile.name}</span>
                        </div>
                      ) : (
                        <div>
                          <Upload size={28} className="mx-auto mb-2 text-slate-400 dark:text-slate-500" />
                          <p className="text-sm text-slate-500 dark:text-slate-400">엑셀 파일 드래그 또는 클릭</p>
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">.xlsx, .xls</p>
                        </div>
                      )}
                    </div>
                    {excelFile && (
                      <button
                        onClick={handleExcelUpload}
                        disabled={excelParsing}
                        className="mt-3 w-full px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-500 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {excelParsing && <Loader2 size={14} className="animate-spin" />}
                        엑셀 파싱
                      </button>
                    )}
                  </>
                ) : (
                  <div>
                    <div className="flex items-center gap-3 mb-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>항목 <span className="text-slate-900 dark:text-slate-100 font-medium">{excelSummary?.itemCount}건</span></span>
                      <span>합계 <span className="text-slate-900 dark:text-slate-100 font-bold">{excelSummary?.totalAmount.toLocaleString()}원</span></span>
                    </div>
                    <div className="overflow-y-auto max-h-60 glass-table text-xs">
                      <table className="w-full">
                        <thead className="bg-slate-50 dark:bg-white/5 sticky top-0">
                          <tr className="text-left">
                            <th className="py-2 px-2 font-medium text-slate-500 dark:text-slate-400 w-8">#</th>
                            <th className="py-2 px-2 font-medium text-slate-500 dark:text-slate-400">내역</th>
                            <th className="py-2 px-2 font-medium text-slate-500 dark:text-slate-400 text-right">금액</th>
                          </tr>
                        </thead>
                        <tbody>
                          {excelItems.map((item) => (
                            <tr key={item.id} className="border-t border-slate-200 dark:border-white/5">
                              <td className="py-1.5 px-2 text-slate-400">{item.item_number}</td>
                              <td className="py-1.5 px-2 text-slate-800 dark:text-slate-200 truncate max-w-[180px]">{item.description}</td>
                              <td className="py-1.5 px-2 text-right font-mono text-slate-900 dark:text-slate-100">{item.amount.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* 영수증 파일 */}
              <div className="glass-card p-5">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3 flex items-center gap-2">
                  <ImageIcon size={18} className="text-blue-500 dark:text-blue-400" />
                  영수증 파일
                  {receiptFiles.some((r) => r.status === "done") && (
                    <span className="text-xs text-emerald-500 font-normal">{receiptFiles.filter((r) => r.status === "done").length}건 완료</span>
                  )}
                </h3>
                <div
                  {...receiptDropzone.getRootProps()}
                  className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors mb-3 ${
                    receiptDropzone.isDragActive
                      ? "border-blue-400 bg-blue-500/10"
                      : "border-slate-300 dark:border-white/10 hover:border-blue-400/50"
                  }`}
                >
                  <input {...receiptDropzone.getInputProps()} />
                  <Upload size={22} className="mx-auto mb-1 text-slate-400 dark:text-slate-500" />
                  <p className="text-sm text-slate-500 dark:text-slate-400">파일 드래그 또는 클릭</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">PNG, JPG, PDF (여러 파일)</p>
                </div>

                {receiptFiles.length > 0 && (
                  <>
                    <div className="overflow-y-auto max-h-48 space-y-1.5 mb-3">
                      {receiptFiles.map((rf, idx) => (
                        <div key={idx} className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-slate-50 dark:bg-white/5 text-xs">
                          {rf.status === "done" && <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />}
                          {rf.status === "error" && <XCircle size={13} className="text-red-500 shrink-0" />}
                          {rf.status === "processing" && <Loader2 size={13} className="text-cyan-500 animate-spin shrink-0" />}
                          {rf.status === "pending" && <div className="w-3.5 h-3.5 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />}
                          <span className="text-slate-600 dark:text-slate-300 truncate flex-1">{rf.file.name}</span>
                          {rf.ocr && (
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                              {rf.ocr.amount?.toLocaleString()}원
                            </span>
                          )}
                          {rf.error && <span className="text-red-500 shrink-0">실패</span>}
                          {rf.status === "pending" && (
                            <button onClick={() => removeReceipt(idx)} className="text-slate-400 hover:text-red-500 shrink-0">
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={handleOcrAll}
                      disabled={ocrProcessing || !receiptFiles.some((r) => r.status === "pending")}
                      className="w-full px-4 py-2 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl text-sm font-medium hover:shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {ocrProcessing && <Loader2 size={14} className="animate-spin" />}
                      {ocrProcessing
                        ? "OCR 처리 중..."
                        : `영수증 ${receiptFiles.filter((r) => r.status === "pending").length}건 분석`}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 3: 검증 결과 */}
        {step === 3 && (
          <div className="space-y-5">
            {/* 상단: 강사 정보 + 액션 버튼 */}
            <div className="flex items-center justify-between">
              <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-2 text-sm text-cyan-600 dark:text-cyan-400">
                강사: <span className="font-bold text-cyan-700 dark:text-cyan-300">{instructorName}</span> · 결의서 {excelItems.length}건 · 영수증{" "}
                {receiptFiles.filter((r) => r.status === "done").length}건
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => router.push("/")}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl text-sm font-medium hover:shadow-lg hover:shadow-cyan-500/25 transition-all"
                >
                  대시보드 보기
                </button>
                <button
                  onClick={() => router.push("/instructors")}
                  className="px-4 py-2 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-medium hover:bg-slate-200 dark:hover:bg-white/10 transition-all"
                >
                  강사 상세
                </button>
                <button
                  onClick={resetAll}
                  className="px-4 py-2 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-medium hover:bg-slate-200 dark:hover:bg-white/10 transition-all"
                >
                  새 강사 업로드
                </button>
              </div>
            </div>

            {/* 검증 버튼 (아직 검증 전) */}
            {!verifySummary && (
              <div className="glass-card p-5 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                  영수증 {receiptFiles.filter((r) => r.status === "done").length}건 OCR 완료. 지출결의서와 매칭하여 검증합니다.
                </p>
                <button
                  onClick={handleVerify}
                  disabled={verifying}
                  className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {verifying && <Loader2 size={16} className="animate-spin" />}
                  자동 매칭 & 검증 실행
                </button>
              </div>
            )}

            {verifySummary && (
              <>
                {/* 검증 요약 카드 */}
                <div className="grid grid-cols-4 gap-3">
                  <VerifCard label="일치" count={verifySummary.matched} total={verifySummary.total} color="green" />
                  <VerifCard label="불일치" count={verifySummary.mismatched} total={verifySummary.total} color="red" />
                  <VerifCard label="영수증 누락" count={verifySummary.missingReceipts} total={verifySummary.total} color="yellow" />
                  <VerifCard label="추가 영수증" count={verifySummary.extraReceipts} total={verifySummary.total} color="blue" />
                </div>

                {/* 검증 상세 결과 */}
                <div className="glass-card p-5">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">검증 상세 결과</h3>
                  <div className="space-y-2">
                    {excelItems.map((item) => {
                      const v = verifications.find((ver) => ver.expense_item_id === item.id);
                      const matchedReceipt = v ? getReceiptForVerification(v.receipt_id) : null;
                      const isExpanded = expandedItems.has(item.id);
                      const receiptAmount = v ? item.amount + (v.amount_diff ?? 0) : null;

                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border overflow-hidden transition-colors ${
                            v?.status === "mismatched"
                              ? "border-red-300 dark:border-red-500/30 bg-red-50/50 dark:bg-red-500/5"
                              : v?.status === "missing_receipt"
                                ? "border-yellow-300 dark:border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-500/5"
                                : v?.status === "matched"
                                  ? "border-emerald-300 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/5"
                                  : "border-slate-200 dark:border-white/10"
                          }`}
                        >
                          <div
                            className="flex items-center gap-3 px-4 py-2.5 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                            onClick={() => toggleExpand(item.id)}
                          >
                            <StatusBadge status={v?.status} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                <span className="text-slate-400 dark:text-slate-500 mr-2">#{item.item_number}</span>
                                {item.description}
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100">{item.amount.toLocaleString()}원</span>
                              {v?.status !== "missing_receipt" && matchedReceipt && (
                                <>
                                  <Link2 size={14} className={v?.amount_match ? "text-emerald-500" : "text-red-400"} />
                                  <span className="text-sm font-mono font-bold text-slate-900 dark:text-slate-100">
                                    {receiptAmount?.toLocaleString()}원
                                  </span>
                                </>
                              )}
                              {v && v.amount_diff !== 0 && v.status !== "missing_receipt" && (
                                <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${
                                  v.amount_diff > 0
                                    ? "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-500/10"
                                    : "text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-500/10"
                                }`}>
                                  {v.amount_diff > 0 ? "+" : ""}{v.amount_diff.toLocaleString()}
                                </span>
                              )}
                              <button className="text-slate-400 dark:text-slate-500">
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-slate-200 dark:border-white/5 px-4 py-3 bg-slate-50/50 dark:bg-white/[0.02]">
                              {matchedReceipt?.ocr ? (
                                <div className="flex gap-4">
                                  {matchedReceipt.preview && (
                                    <div
                                      className="w-20 h-20 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 cursor-pointer shrink-0"
                                      onClick={() => setPreviewImage(matchedReceipt.preview)}
                                    >
                                      <img src={matchedReceipt.preview} alt="" className="w-full h-full object-cover" />
                                    </div>
                                  )}
                                  <div className="flex-1 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">파일명</span>
                                      <span className="text-slate-800 dark:text-slate-200 truncate ml-2">{matchedReceipt.file.name}</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">유형</span>
                                      {categoryBadge(matchedReceipt.ocr.sub_type)}
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">판매자</span>
                                      <span className="text-slate-800 dark:text-slate-200">{matchedReceipt.ocr.vendor}</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">날짜</span>
                                      <span className="text-slate-800 dark:text-slate-200">{matchedReceipt.ocr.date ?? "-"}</span>
                                    </div>
                                    {matchedReceipt.ocr.route && (
                                      <div className="flex justify-between col-span-2">
                                        <span className="text-slate-500">경로</span>
                                        <span className="text-slate-800 dark:text-slate-200">{matchedReceipt.ocr.route}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ) : v?.status === "missing_receipt" ? (
                                <div className="flex items-center gap-2 text-sm text-yellow-600 dark:text-yellow-400">
                                  <AlertCircle size={16} />
                                  매칭되는 영수증을 찾을 수 없습니다
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 text-sm text-slate-500">
                                  <AlertCircle size={16} />
                                  영수증 정보를 불러올 수 없습니다
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* 이미지 미리보기 모달 */}
      {previewImage && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-8"
          onClick={() => setPreviewImage(null)}
        >
          <button
            className="absolute top-4 right-4 text-slate-300 dark:text-slate-400 hover:text-white dark:hover:text-slate-100"
            onClick={() => setPreviewImage(null)}
          >
            <X size={32} />
          </button>
          <img
            src={previewImage}
            alt="영수증 미리보기"
            className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

function VerifCard({
  label,
  count,
  total,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const colorMap: Record<string, string> = {
    green: "from-emerald-500 to-teal-600",
    red: "from-red-500 to-rose-600",
    yellow: "from-amber-500 to-orange-500",
    blue: "from-blue-500 to-indigo-600",
  };
  return (
    <div className="glass-card p-4">
      <div className={`w-8 h-1.5 rounded-full bg-gradient-to-r ${colorMap[color] ?? colorMap.blue} mb-2`} />
      <p className="text-xs text-slate-500 dark:text-slate-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{count}</p>
      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">/ {total}건</p>
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  if (!status) return <span className="text-slate-400 dark:text-slate-500">-</span>;
  const map: Record<string, { icon: React.ReactNode; text: string; cls: string }> = {
    matched: { icon: <CheckCircle2 size={14} />, text: "일치", cls: "text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-500/20" },
    mismatched: { icon: <XCircle size={14} />, text: "불일치", cls: "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-500/20" },
    missing_receipt: { icon: <AlertCircle size={14} />, text: "누락", cls: "text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-500/20" },
    extra_receipt: { icon: <AlertCircle size={14} />, text: "추가", cls: "text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-500/20" },
  };
  const info = map[status] ?? map.missing_receipt;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium ${info.cls}`}>
      {info.icon} {info.text}
    </span>
  );
}
