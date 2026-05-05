import { NextRequest, NextResponse } from "next/server";
import { generateStructured } from "@/lib/ai";
import { ratelimit } from "@/lib/ratelimit";

const SYSTEM_PROMPT = `You are a behavioral pattern extraction system. Given a raw user input describing something that just happened, extract the following fields with confidence scores (0.0–1.0):

- trigger: what initiated or preceded the behavior
- thought: what did their mind tell them was true in that moment — about themselves, the situation, or what would happen
- emotion: emotional state experienced
- behavior: what the person actually did
- reward_type: what the behavior provided (relief, distraction, validation, etc.)
- loop_type: a canonical 2-4 word label for the underlying behavioral pattern, using consistent vocabulary across similar events. Examples: "task avoidance", "anxiety checking", "social rumination", "impulse eating", "validation seeking", "doom scrolling", "conflict avoidance", "perfectionism paralysis". This should be the SAME label for any event that represents the same behavioral archetype, regardless of the specific situation.

Rules:
1. Return null for any field you cannot infer from the text — do not guess
2. Confidence reflects how clearly the field is expressed in the input
3. Keep values concise (2–6 words)
4. Never add information not present in the input
5. loop_type must always be a string (never null) — every behavior has a pattern

Respond ONLY with valid JSON matching this shape:
{
  "trigger": { "value": string, "confidence": number } | null,
  "thought": { "value": string, "confidence": number } | null,
  "emotion": { "value": string, "confidence": number } | null,
  "behavior": { "value": string, "confidence": number } | null,
  "reward_type": { "value": string, "confidence": number } | null,
  "loop_type": string
}`;

type ExtractResult = {
  trigger: { value: string; confidence: number } | null;
  thought: { value: string; confidence: number } | null;
  emotion: { value: string; confidence: number } | null;
  behavior: { value: string; confidence: number } | null;
  reward_type: { value: string; confidence: number } | null;
  loop_type: string;
};

const extractSchema = {
  type: "object",
  properties: {
    trigger: {
      type: "object",
      nullable: true,
      properties: {
        value: { type: "string" },
        confidence: { type: "number" },
      },
      required: ["value", "confidence"],
    },
    thought: {
      type: "object",
      nullable: true,
      properties: {
        value: { type: "string" },
        confidence: { type: "number" },
      },
      required: ["value", "confidence"],
    },
    emotion: {
      type: "object",
      nullable: true,
      properties: {
        value: { type: "string" },
        confidence: { type: "number" },
      },
      required: ["value", "confidence"],
    },
    behavior: {
      type: "object",
      nullable: true,
      properties: {
        value: { type: "string" },
        confidence: { type: "number" },
      },
      required: ["value", "confidence"],
    },
    reward_type: {
      type: "object",
      nullable: true,
      properties: {
        value: { type: "string" },
        confidence: { type: "number" },
      },
      required: ["value", "confidence"],
    },
    loop_type: { type: "string" },
  },
  required: ["loop_type"],
};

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

  const result = await generateStructured<ExtractResult>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: text,
    responseSchema: extractSchema,
    temperature: 0.2,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json(result.data);
}
