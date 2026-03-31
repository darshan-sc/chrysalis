import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { ratelimit } from "@/lib/ratelimit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
  const { success } = await ratelimit.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  
  const { text } = await req.json();
  if (!text?.trim()) {
    return NextResponse.json({ error: "text required" }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your_openai_api_key_here") {
    return NextResponse.json({ error: "OPENAI_API_KEY not configured" }, { status: 500 });
  }

  const client = new OpenAI({ apiKey });

  const response = await client.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });

  return NextResponse.json({ embedding: response.data[0].embedding });
}
