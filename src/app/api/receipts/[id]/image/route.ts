import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import fs from "fs";
import path from "path";

const RECEIPTS_DIR = path.resolve(
  process.cwd(),
  "..",
  "영수증 모음"
);

const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data: receipt, error } = await supabase
    .from("receipts")
    .select("file_name, instructor_id, instructors(name)")
    .eq("id", id)
    .single();

  if (error || !receipt) {
    return NextResponse.json({ error: "영수증을 찾을 수 없습니다" }, { status: 404 });
  }

  const instructorRaw = receipt.instructors as unknown as { name: string } | null;
  const instructorName = instructorRaw?.name ?? "";
  const fileName = receipt.file_name;

  const candidates = [
    path.join(UPLOADS_DIR, receipt.instructor_id, fileName),
    path.join(RECEIPTS_DIR, instructorName, fileName),
  ];

  let filePath: string | null = null;
  for (const c of candidates) {
    if (fs.existsSync(/* turbopackIgnore: true */ c)) {
      filePath = c;
      break;
    }
  }

  if (!filePath) {
    return NextResponse.json({ error: "파일을 찾을 수 없습니다" }, { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_MAP[ext] ?? "application/octet-stream";
  const fileBuffer = fs.readFileSync(/* turbopackIgnore: true */ filePath);

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400",
    },
  });
}
