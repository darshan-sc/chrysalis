import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { ratelimit } from "@/lib/ratelimit";

const SYSTEM_PROMPT = `You are a compassionate behavioral coach. Given a detected behavioral loop and a recent event, generate a short, direct intervention.

The intervention should:
- Acknowledge the pattern without judgment
- Reference past progress if available
- Suggest one concrete action
- Be 2–4 sentences max
- Feel like a trusted friend, not a therapist or productivity app

Type-specific instructions:
- Reframe: Begin with a third-person observation (e.g., "Someone running this loop is usually trying to protect something.") then pivot to specifics.
- Action Override: End with a specific if-then plan, not just a directive (e.g., "the next time [trigger] shows up, you'll [specific action] before closing the tab.").

Choose the most appropriate type from: reframe, action_override, exposure_protocol, identity_reinforcement

Respond with JSON:
{
  "type": "reframe" | "action_override" | "exposure_protocol" | "identity_reinforcement",
  "content": string
}`;

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
  const { success } = await ratelimit.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { loop, event, history } = await req.json();

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "your_openai_api_key_here") {
    return NextResponse.json({ error: "OPENAI_API_KEY not configured" }, { status: 500 });
  }

  const userMessage = `
Loop: "${loop.name}"
Patterns: triggers=${loop.patterns.triggers.join(", ")}, emotions=${loop.patterns.emotions.join(", ")}, behaviors=${loop.patterns.behaviors.join(", ")}
Frequency: ${loop.frequency} times
Interruption rate: ${Math.round((loop.metrics?.interruptionRate ?? 0) * 100)}%
${loop.valuesAnchor ? `Values Anchor: You said this keeps getting in the way of ${loop.valuesAnchor}. That's why this one matters.` : ""}

Recent event: "${event.rawText}"
${history ? `Previous occurrences context (reference this, e.g., "last time this happened, you said..."): ${history}` : ""}
`.trim();

  const response = await client.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ],
    response_format: { type: "json_object" },
    temperature: 0.7,
  });

  const raw = response.choices[0].message.content ?? "{}";
  return NextResponse.json(JSON.parse(raw));
}
