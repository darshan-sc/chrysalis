import { NextRequest, NextResponse } from "next/server";
import { generateStructured } from "@/lib/ai";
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

type InterveneResult = {
  type: "reframe" | "action_override" | "exposure_protocol" | "identity_reinforcement";
  content: string;
};

const interveneSchema = {
  type: "object",
  properties: {
    type: {
      type: "string",
      enum: ["reframe", "action_override", "exposure_protocol", "identity_reinforcement"],
    },
    content: { type: "string" },
  },
  required: ["type", "content"],
};

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") ?? "anonymous";
  const { success } = await ratelimit.limit(ip);
  if (!success) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  const { loop, event, history } = await req.json();

  const userMessage = `
Loop: "${loop.name}"
Patterns: triggers=${loop.patterns.triggers.join(", ")}, emotions=${loop.patterns.emotions.join(", ")}, behaviors=${loop.patterns.behaviors.join(", ")}
Frequency: ${loop.frequency} times
Interruption rate: ${Math.round((loop.metrics?.interruptionRate ?? 0) * 100)}%
${loop.valuesAnchor ? `Values Anchor: You said this keeps getting in the way of ${loop.valuesAnchor}. That's why this one matters.` : ""}

Recent event: "${event.rawText}"
${history ? `Previous occurrences context (reference this, e.g., "last time this happened, you said..."): ${history}` : ""}
`.trim();

  const result = await generateStructured<InterveneResult>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: userMessage,
    responseSchema: interveneSchema,
    temperature: 0.7,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json(result.data);
}
