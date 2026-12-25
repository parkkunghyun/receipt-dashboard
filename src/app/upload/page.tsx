"use client";

import { useState, useCallback, useRef, useEffect } from "react";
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
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [instructorName, setInstructorName] = useState("");
  const [instructorId, setInstructorId] = useState<string | null>(null);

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

  // cleanup previews only on unmount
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
    accept: {
      "image/*": [".png", ".jpg", ".jpeg"],
      "application/pdf": [".pdf"],
    },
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
        const res = await fetch("/api/ocr", { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setReceiptFiles((prev) =>
          prev.map((r, idx) => (idx === i ? { ...r, status: "done" as const, ocr: data.ocr } : r))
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

  const categoryBadge = (cat: string) => {
    const colors: Record<string, string> = {
      KTX: "bg-blue-500/20 text-blue-400",
      "시외버스": "bg-teal-500/20 text-teal-400",
      "택시": "bg-orange-500/20 text-orange-400",
      "숙박": "bg-purple-500/20 text-purple-400",
      "교통": "bg-blue-500/20 text-blue-400",
      "기타": "bg-slate-500/20 text-slate-400",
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
        <h2 className="text-2xl font-bold text-slate-100 mb-6">영수증 업로드 & 검증</h2>

        {/* 단계 표시 */}
        <div className="flex items-center gap-4 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  step >= s ? "bg-gradient-to-r from-cyan-500 to-violet-500 text-white" : "bg-slate-700 text-slate-500"
                }`}
              >
                {step > s ? <CheckCircle2 size={16} /> : s}
              </div>
              <span className={`text-sm ${step >= s ? "text-slate-100 font-medium" : "text-slate-500"}`}>
                {s === 1 ? "강사 선택" : s === 2 ? "파일 업로드" : "검증 결과"}
              </span>
              {s < 3 && <div className="w-12 h-px bg-slate-700 mx-2" />}
            </div>
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="glass-card p-6 max-w-md">
            <h3 className="text-lg font-semibold text-slate-100 mb-4">강사 선택</h3>
            <input
              type="text"
              value={instructorName}
              onChange={(e) => setInstructorName(e.target.value)}
              placeholder="강사명을 입력하세요"
              className="w-full px-4 py-2.5 bg-white/5 backdrop-blur border border-white/10 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/30 focus:border-cyan-400/30"
              onKeyDown={(e) => e.key === "Enter" && handleInstructorSubmit()}
            />
            <button
              onClick={handleInstructorSubmit}
              className="mt-4 w-full px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 transition-all"
            >
              다음
            </button>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-6">
            {/* 현재 강사 표시 */}
            <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-2 text-sm text-cyan-400">
              강사: <span className="font-bold text-cyan-300">{instructorName}</span>
            </div>

            {/* 지출결의서 엑셀 */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
                <FileSpreadsheet size={20} className="text-emerald-400" />
                지출결의서 엑셀
              </h3>
              <div
                {...excelDropzone.getRootProps()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  excelDropzone.isDragActive ? "border-emerald-400 bg-emerald-500/10" : "border-white/10 hover:border-emerald-400/50"
                }`}
              >
                <input {...excelDropzone.getInputProps()} />
                {excelFile ? (
                  <div className="flex items-center justify-center gap-2">
                    <FileSpreadsheet size={20} className="text-emerald-400" />
                    <span className="font-medium text-slate-200">{excelFile.name}</span>
                  </div>
                ) : (
                  <div>
                    <Upload size={32} className="mx-auto mb-2 text-slate-500" />
                    <p className="text-slate-400">지출결의서 엑셀 파일을 드래그하거나 클릭하세요</p>
                    <p className="text-xs text-slate-500 mt-1">.xlsx, .xls</p>
                  </div>
                )}
              </div>
              {excelFile && !excelItems.length && (
                <button
                  onClick={handleExcelUpload}
                  disabled={excelParsing}
                  className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-xl font-medium hover:bg-emerald-500 disabled:opacity-50 flex items-center gap-2"
                >
                  {excelParsing && <Loader2 size={16} className="animate-spin" />}
                  엑셀 파싱
                </button>
              )}

              {excelItems.length > 0 && excelSummary && (
                <div className="mt-4">
                  <div className="flex items-center gap-4 mb-3 text-sm">
                    <span className="text-slate-400">
                      작성자: <span className="text-slate-100 font-medium">{excelSummary.authorName ?? "-"}</span>
                    </span>
                    <span className="text-slate-400">
                      항목: <span className="text-slate-100 font-medium">{excelSummary.itemCount}건</span>
                    </span>
                    <span className="text-slate-400">
                      합계: <span className="text-slate-100 font-bold">{excelSummary.totalAmount.toLocaleString()}원</span>
                    </span>
                  </div>
                  <div className="overflow-x-auto glass-table">
                    <table className="w-full text-sm">
                      <thead className="bg-white/5">
                        <tr className="text-left">
                          <th className="py-2.5 px-3 font-medium text-slate-400 w-10">#</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400">내역</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400 text-right">금액</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400">비고</th>
                        </tr>
                      </thead>
                      <tbody>
                        {excelItems.map((item) => (
                          <tr key={item.id} className="border-t border-white/5">
                            <td className="py-2 px-3 text-slate-500">{item.item_number}</td>
                            <td className="py-2 px-3 text-slate-200">{item.description}</td>
                            <td className="py-2 px-3 text-right font-mono text-slate-100">{item.amount.toLocaleString()}원</td>
                            <td className="py-2 px-3 text-slate-500 text-xs">{item.notes}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-white/5 font-bold">
                        <tr>
                          <td className="py-2.5 px-3 text-slate-200" colSpan={2}>합계</td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-100">
                            {excelItems.reduce((s, i) => s + i.amount, 0).toLocaleString()}원
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* 영수증 파일 */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-slate-100 mb-4 flex items-center gap-2">
                <ImageIcon size={20} className="text-blue-400" />
                영수증 파일
              </h3>
              <div
                {...receiptDropzone.getRootProps()}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                  receiptDropzone.isDragActive ? "border-blue-400 bg-blue-500/10" : "border-white/10 hover:border-blue-400/50"
                }`}
              >
                <input {...receiptDropzone.getInputProps()} />
                <Upload size={32} className="mx-auto mb-2 text-slate-500" />
                <p className="text-slate-400">영수증 파일들을 드래그하거나 클릭하세요</p>
                <p className="text-xs text-slate-500 mt-1">PNG, JPG, PDF (여러 파일 가능)</p>
              </div>

              {receiptFiles.length > 0 && (
                <div className="mt-4">
                  {/* 그리드 형태로 미리보기 */}
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                    {receiptFiles.map((rf, idx) => (
                      <div
                        key={idx}
                        className={`border rounded-xl overflow-hidden ${
                          rf.status === "done"
                            ? "border-emerald-500/30"
                            : rf.status === "error"
                              ? "border-red-500/30"
                              : rf.status === "processing"
                                ? "border-blue-500/30"
                                : "border-white/10"
                        }`}
                      >
                        {/* 이미지 미리보기 */}
                        <div
                          className="h-40 bg-slate-800/50 flex items-center justify-center cursor-pointer relative"
                          onClick={() => rf.preview && setPreviewImage(rf.preview)}
                        >
                          {rf.preview ? (
                            <>
                              <img
                                src={rf.preview}
                                alt={rf.file.name}
                                className="w-full h-full object-contain"
                              />
                              <div className="absolute inset-0 bg-black/0 hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
                                <Eye size={24} className="text-white drop-shadow" />
                              </div>
                            </>
                          ) : (
                            <FileText size={40} className="text-slate-600" />
                          )}
                          {rf.status === "processing" && (
                            <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center">
                              <Loader2 size={28} className="text-cyan-400 animate-spin" />
                            </div>
                          )}
                        </div>

                        {/* 파일 정보 + OCR 결과 */}
                        <div className="p-3">
                          <div className="flex items-center gap-2 mb-2">
                            {rf.status === "done" && <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />}
                            {rf.status === "error" && <XCircle size={14} className="text-red-400 shrink-0" />}
                            {rf.status === "pending" && <div className="w-3.5 h-3.5 rounded-full bg-slate-600 shrink-0" />}
                            <span className="text-xs text-slate-400 truncate flex-1">{rf.file.name}</span>
                            {rf.status === "pending" && (
                              <button onClick={() => removeReceipt(idx)} className="text-slate-500 hover:text-red-400">
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>

                          {rf.ocr && (
                            <div className="space-y-1 text-xs">
                              <div className="flex justify-between">
                                <span className="text-slate-500">금액</span>
                                <span className="font-mono font-bold text-emerald-400">
                                  {rf.ocr.amount?.toLocaleString()}원
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">날짜</span>
                                <span className="text-slate-300">{rf.ocr.date ?? "-"}</span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span className="text-slate-500">유형</span>
                                {categoryBadge(rf.ocr.sub_type)}
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">판매자</span>
                                <span className="truncate ml-2 text-right text-slate-300">{rf.ocr.vendor}</span>
                              </div>
                              {rf.ocr.route && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">경로</span>
                                  <span className="truncate ml-2 text-right text-slate-300">{rf.ocr.route}</span>
                                </div>
                              )}
                              {rf.ocr.detail && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">상세</span>
                                  <span className="truncate ml-2 text-right text-slate-300">{rf.ocr.detail}</span>
                                </div>
                              )}
                            </div>
                          )}
                          {rf.error && <p className="text-xs text-red-400 mt-1">{rf.error}</p>}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      onClick={handleOcrAll}
                      disabled={ocrProcessing || !receiptFiles.some((r) => r.status === "pending")}
                      className="px-4 py-2.5 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 flex items-center gap-2"
                    >
                      {ocrProcessing && <Loader2 size={16} className="animate-spin" />}
                      {ocrProcessing
                        ? "OCR 처리 중..."
                        : `영수증 ${receiptFiles.filter((r) => r.status === "pending").length}건 분석 시작`}
                    </button>
                    {receiptFiles.some((r) => r.status === "done") && (
                      <span className="text-sm text-emerald-400">
                        {receiptFiles.filter((r) => r.status === "done").length}건 분석 완료
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 3: 검증 결과 */}
        {step === 3 && (
          <div className="space-y-6">
            {/* 현재 강사 표시 */}
            <div className="bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-2 text-sm text-cyan-400">
              강사: <span className="font-bold text-cyan-300">{instructorName}</span> · 지출결의서 {excelItems.length}건 · 영수증{" "}
              {receiptFiles.filter((r) => r.status === "done").length}건
            </div>

            {/* OCR 결과 요약 테이블 */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-semibold text-slate-100 mb-4">영수증 OCR 결과</h3>
              <div className="overflow-x-auto glass-table">
                <table className="w-full text-sm">
                  <thead className="bg-white/5">
                    <tr className="text-left">
                      <th className="py-2.5 px-3 font-medium text-slate-400">미리보기</th>
                      <th className="py-2.5 px-3 font-medium text-slate-400">파일명</th>
                      <th className="py-2.5 px-3 font-medium text-slate-400">유형</th>
                      <th className="py-2.5 px-3 font-medium text-slate-400">날짜</th>
                      <th className="py-2.5 px-3 font-medium text-slate-400 text-right">금액</th>
                      <th className="py-2.5 px-3 font-medium text-slate-400">판매자/경로</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receiptFiles
                      .filter((r) => r.status === "done")
                      .map((rf, idx) => (
                        <tr key={idx} className="border-t border-white/5">
                          <td className="py-2 px-3">
                            {rf.preview ? (
                              <img
                                src={rf.preview}
                                alt=""
                                className="w-12 h-12 object-cover rounded cursor-pointer border border-white/10"
                                onClick={() => setPreviewImage(rf.preview)}
                              />
                            ) : (
                              <div className="w-12 h-12 bg-slate-800/50 rounded flex items-center justify-center">
                                <FileText size={18} className="text-slate-500" />
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 text-xs text-slate-400 max-w-32 truncate">{rf.file.name}</td>
                          <td className="py-2 px-3">{rf.ocr && categoryBadge(rf.ocr.sub_type)}</td>
                          <td className="py-2 px-3 text-xs text-slate-300">{rf.ocr?.date ?? "-"}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-100">
                            {rf.ocr?.amount?.toLocaleString()}원
                          </td>
                          <td className="py-2 px-3 text-xs text-slate-400">
                            {rf.ocr?.vendor}
                            {rf.ocr?.route && <span className="block text-slate-500">{rf.ocr.route}</span>}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                  <tfoot className="bg-white/5 font-bold">
                    <tr>
                      <td className="py-2.5 px-3 text-slate-200" colSpan={4}>영수증 합계</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-100">
                        {receiptFiles
                          .filter((r) => r.status === "done")
                          .reduce((s, r) => s + (r.ocr?.amount ?? 0), 0)
                          .toLocaleString()}원
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {!verifySummary && (
              <div className="glass-card p-6 text-center">
                <button
                  onClick={handleVerify}
                  disabled={verifying}
                  className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-violet-500 text-white rounded-xl font-medium hover:shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {verifying && <Loader2 size={16} className="animate-spin" />}
                  지출결의서와 자동 매칭 & 검증 실행
                </button>
              </div>
            )}

            {verifySummary && (
              <>
                <div className="grid grid-cols-4 gap-4">
                  <VerifCard label="일치" count={verifySummary.matched} total={verifySummary.total} color="green" />
                  <VerifCard label="불일치" count={verifySummary.mismatched} total={verifySummary.total} color="red" />
                  <VerifCard
                    label="영수증 누락"
                    count={verifySummary.missingReceipts}
                    total={verifySummary.total}
                    color="yellow"
                  />
                  <VerifCard
                    label="추가 영수증"
                    count={verifySummary.extraReceipts}
                    total={verifySummary.total}
                    color="blue"
                  />
                </div>

                <div className="glass-card p-6">
                  <h3 className="text-lg font-semibold text-slate-100 mb-4">검증 상세 결과</h3>
                  <div className="overflow-x-auto glass-table">
                    <table className="w-full text-sm">
                      <thead className="bg-white/5">
                        <tr className="text-left">
                          <th className="py-2.5 px-3 font-medium text-slate-400 w-20">상태</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400">지출결의서 내역</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400 text-right">결의서 금액</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400 text-right">영수증 금액</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400 text-right">차이</th>
                          <th className="py-2.5 px-3 font-medium text-slate-400">비고</th>
                        </tr>
                      </thead>
                      <tbody>
                        {excelItems.map((item) => {
                          const v = verifications.find((ver) => ver.expense_item_id === item.id);
                          const receiptAmount = v ? item.amount + (v.amount_diff ?? 0) : null;
                          return (
                            <tr
                              key={item.id}
                              className={`border-t border-white/5 ${
                                v?.status === "mismatched"
                                  ? "bg-red-500/5"
                                  : v?.status === "missing_receipt"
                                    ? "bg-yellow-500/5"
                                    : v?.status === "matched"
                                      ? "bg-emerald-500/5"
                                      : ""
                              }`}
                            >
                              <td className="py-2.5 px-3">
                                <StatusBadge status={v?.status} />
                              </td>
                              <td className="py-2.5 px-3 text-slate-200">{item.description}</td>
                              <td className="py-2.5 px-3 text-right font-mono text-slate-200">{item.amount.toLocaleString()}원</td>
                              <td className="py-2.5 px-3 text-right font-mono">
                                {v?.status === "missing_receipt" ? (
                                  <span className="text-yellow-400">-</span>
                                ) : receiptAmount != null ? (
                                  <span className="text-slate-200">{receiptAmount.toLocaleString()}원</span>
                                ) : (
                                  <span className="text-slate-500">-</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-xs">
                                {v && v.amount_diff !== 0 && v.status !== "missing_receipt" ? (
                                  <span className={v.amount_diff > 0 ? "text-red-400" : "text-blue-400"}>
                                    {v.amount_diff > 0 ? "+" : ""}
                                    {v.amount_diff.toLocaleString()}원
                                  </span>
                                ) : v?.status === "matched" ? (
                                  <span className="text-emerald-400">0</span>
                                ) : null}
                              </td>
                              <td className="py-2.5 px-3 text-slate-500 text-xs">{v?.notes}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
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
            className="absolute top-4 right-4 text-slate-400 hover:text-slate-100"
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
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-slate-100">{count}</p>
      <p className="text-xs text-slate-500 mt-1">/ {total}건</p>
    </div>
  );
}

function StatusBadge({ status }: { status?: string }) {
  if (!status) return <span className="text-slate-500">-</span>;
  const map: Record<string, { icon: React.ReactNode; text: string; cls: string }> = {
    matched: { icon: <CheckCircle2 size={14} />, text: "일치", cls: "text-emerald-400 bg-emerald-500/20" },
    mismatched: { icon: <XCircle size={14} />, text: "불일치", cls: "text-red-400 bg-red-500/20" },
    missing_receipt: { icon: <AlertCircle size={14} />, text: "누락", cls: "text-yellow-400 bg-yellow-500/20" },
    extra_receipt: { icon: <AlertCircle size={14} />, text: "추가", cls: "text-blue-400 bg-blue-500/20" },
  };
  const info = map[status] ?? map.missing_receipt;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${info.cls}`}>
      {info.icon} {info.text}
    </span>
  );
}
