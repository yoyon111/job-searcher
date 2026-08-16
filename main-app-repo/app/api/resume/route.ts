import mammoth from "mammoth";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const file = form.get("resume");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing resume file" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();

  if (name.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return NextResponse.json({ text: result.value.trim() });
  }

  if (name.endsWith(".txt") || name.endsWith(".md")) {
    return NextResponse.json({ text: buffer.toString("utf8").trim() });
  }

  return NextResponse.json(
    { error: "Use a DOCX, TXT, or Markdown resume. PDF parsing can be added next." },
    { status: 415 },
  );
}
