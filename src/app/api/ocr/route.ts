import { NextRequest, NextResponse } from "next/server";
import { extractReceiptData } from "@/lib/openai";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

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
    const base64 = buffer.toString("base64");

    let mimeType = file.type;
    if (!mimeType || mimeType === "application/octet-stream") {
      const ext = file.name.split(".").pop()?.toLowerCase();
      const mimeMap: Record<string, string> = {
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        pdf: "application/pdf",
      };
      mimeType = mimeMap[ext ?? ""] ?? "image/png";
    }

    const ocrResult = await extractReceiptData(base64, mimeType, buffer, file.name);

    // 로컬에 파일 저장
    const uploadsDir = path.resolve(process.cwd(), "uploads", instructorId);
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.writeFileSync(path.join(uploadsDir, file.name), buffer);

    // DB에 영수증 저장
    const { data: receipt, error } = await supabase
      .from("receipts")
      .insert({
        instructor_id: instructorId,
        file_name: file.name,
        file_url: null,
        file_type: mimeType,
        ocr_raw: ocrResult,
        amount: ocrResult.amount,
        date: ocrResult.date || (period ? `${period}-15` : null),
        category: ocrResult.category,
        sub_type: ocrResult.sub_type,
        vendor: ocrResult.vendor,
        route: ocrResult.route,
        detail: ocrResult.detail,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ receipt, ocr: ocrResult });
  } catch (error) {
    console.error("OCR 처리 오류:", error);
    return NextResponse.json(
      { error: `OCR 처리 실패: ${error instanceof Error ? error.message : "알 수 없는 오류"}` },
      { status: 500 }
    );
  }
}
