import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { ratelimit } from "@/lib/ratelimit";

const SYSTEM_PROMPT = `You are writing a brief identity reflection for someone who is actively working to change a behavioral pattern.

Given data about their loop history and recent interruptions, write 2–4 sentences that:
- Are grounded in their actual numbers (don't invent)
- Frame progress as identity shift, not behavior change ("you're becoming..." not "you did...")
- Use "becoming" not "you are now" — change is a process, not a switch
- Are warm but not effusive — direct, honest, a little poetic
- End on what they're becoming, not what they've done

Never use words like: "impressive", "amazing", "great job", "well done", "proud"
Never use exclamation marks.

Respond with plain text only — no JSON, no markdown.`;

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
  const { success } = await ratelimit.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { loop, totalInterruptions, recentInterruptions, weeksActive } = await req.json();

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "your_openai_api_key_here") {
    return NextResponse.json({ error: "OPENAI_API_KEY not configured" }, { status: 500 });
  }

  const userMessage = `
Loop: "${loop.name}"
Primary behavior: ${loop.patterns.behaviors[0] ?? "unknown"}
Primary emotion: ${loop.patterns.emotions[0] ?? "unknown"}
Total times loop fired: ${loop.frequency}
Total interruptions: ${totalInterruptions}
Interruptions in the last 7 days: ${recentInterruptions}
Weeks since first logged: ${weeksActive}
Current interruption rate: ${Math.round((loop.metrics?.interruptionRate ?? 0) * 100)}%
`.trim();

  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ],
    temperature: 0.6,
    max_tokens: 200,
  });

  const text = response.choices[0].message.content?.trim() ?? "";
  return NextResponse.json({ text });
}
