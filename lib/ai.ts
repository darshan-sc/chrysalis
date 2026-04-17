import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

// Lazy initialization — SDKs only instantiated on first call
let geminiClient: GoogleGenAI | null = null;
let groqClient: Groq | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY not configured");
    }
    geminiClient = new GoogleGenAI({ apiKey });
  }
  return geminiClient;
}

function getGroqClient(): Groq {
  if (!groqClient) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error("GROQ_API_KEY not configured");
    }
    groqClient = new Groq({ apiKey });
  }
  return groqClient;
}

/**
 * Configuration options for structured JSON generation
 */
export interface GenerateStructuredOpts {
  systemPrompt: string;
  userPrompt: string;
  responseSchema: Record<string, unknown>;
  temperature?: number;
}

/**
 * Result wrapper for generated content
 */
export type GenerateResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

/**
 * Generate structured JSON output using Gemini 2.5 Flash with Groq fallback.
 *
 * Primary: Gemini 2.5 Flash with responseSchema for JSON-schema-compliant output.
 * Fallback: Groq llama-3.3-70b-versatile with schema appended to system prompt.
 *
 * Retries Gemini up to 2x on 429/5xx before falling back to Groq.
 */
export async function generateStructured<T>(
  opts: GenerateStructuredOpts
): Promise<GenerateResult<T>> {
  const { systemPrompt, userPrompt, responseSchema, temperature = 0.2 } = opts;

  // Try Gemini first with 2 retries
  let lastGeminiError: string | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            role: "user",
            parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
          },
        ],
        config: {
          temperature,
          responseMimeType: "application/json",
          responseSchema,
        },
      });

      const text = response.text ?? "{}";
      try {
        const data = JSON.parse(text) as T;
        console.log("[ai] gemini ok");
        return { ok: true, data };
      } catch (parseErr) {
        const msg =
          parseErr instanceof Error ? parseErr.message : String(parseErr);
        console.error(`[ai] gemini parse failed: ${msg}`);
        lastGeminiError = `Parse error: ${msg}`;
        break; // Don't retry on parse failure
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const statusCode =
        err instanceof Error && "status" in err ? (err as any).status : null;

      // Retry on 429 (rate limit) or 5xx
      if (statusCode === 429 || (statusCode && statusCode >= 500)) {
        if (attempt < 2) {
          console.warn(
            `[ai] gemini ${statusCode}, retry ${attempt + 1}/2 after 500ms`
          );
          await new Promise((resolve) => setTimeout(resolve, 500));
          continue;
        }
      }

      lastGeminiError = msg;
      console.warn(`[ai] gemini failed: ${msg}`);
      break;
    }
  }

  // Fallback to Groq
  try {
    console.warn("[ai] falling back to groq");
    const groq = getGroqClient();

    // Append schema as JSON to system prompt for Groq
    const schemaJson = JSON.stringify(responseSchema);
    const groqSystemPrompt = `${systemPrompt}\n\nYou MUST respond with valid JSON matching this schema:\n${schemaJson}`;

    const chat = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: groqSystemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature,
    });

    const text = chat.choices[0].message.content ?? "{}";
    try {
      const data = JSON.parse(text) as T;
      console.log("[ai] groq fallback ok");
      return { ok: true, data };
    } catch (parseErr) {
      const msg =
        parseErr instanceof Error ? parseErr.message : String(parseErr);
      console.error(`[ai] groq parse failed: ${msg}`);
      return { ok: false, error: `Groq parse error: ${msg}` };
    }
  } catch (groqErr) {
    const msg = groqErr instanceof Error ? groqErr.message : String(groqErr);
    console.error(`[ai] groq failed: ${msg}`);
    return {
      ok: false,
      error: `Gemini: ${lastGeminiError}; Groq: ${msg}`,
    };
  }
}

/**
 * Generate an embedding vector for a single text using Gemini.
 *
 * Uses gemini-embedding-001 (768-dim) by default, no Groq fallback.
 */
export async function generateEmbedding(
  text: string
): Promise<GenerateResult<number[]>> {
  try {
    const ai = getGeminiClient();
    const result = await ai.models.embedContent({
      model: "gemini-embedding-001",
      contents: text,
    });

    const embedding = result.embeddings?.[0]?.values ?? [];
    if (embedding.length === 0) {
      return { ok: false, error: "No embedding returned from Gemini" };
    }

    console.log("[ai] embedding ok");
    return { ok: true, data: embedding };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[ai] embedding failed: ${msg}`);
    return { ok: false, error: `Embedding error: ${msg}` };
  }
}
