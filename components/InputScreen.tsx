"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { saveRawEvent, saveStructuredEvent, USER_ID } from "@/lib/db";
import type { RawEvent, StructuredEvent } from "@/lib/db";

const QUICK_TAPS = [
  "felt the pull and didn't do the thing",
  "the thought said no",
  "opened it, felt something, closed it",
  "started something I didn't mean to",
  "checked again even though I knew",
  "said something I already regret",
];

interface Props {
  onExtracted: (rawEvent: RawEvent, extracted: Partial<StructuredEvent>) => void;
}

export default function InputScreen({ onExtracted }: Props) {
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [focused, setFocused] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { textareaRef.current?.focus(); }, []);

  const submit = useCallback(
    async (inputText: string, mode: "voice" | "text" | "quick_tap") => {
      if (!inputText.trim() || processing) return;
      setProcessing(true);
      setError("");
      try {
        const rawEvent = await saveRawEvent(inputText.trim(), mode);
        const extractRes = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: inputText.trim() }) });
        if (!extractRes.ok) { const e = await extractRes.json(); throw new Error(e.error ?? "extraction failed"); }
        const extracted = await extractRes.json();

        // Embed the canonical loop_type label — same pattern always gets same label
        const embedText = extracted.loop_type || inputText.trim();
        const embedRes = await fetch("/api/embed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: embedText }) });
        if (!embedRes.ok) console.warn("[embed] failed, storing empty embedding");
        const { embedding } = embedRes.ok ? await embedRes.json() : { embedding: [] };
        const structuredEvent = await saveStructuredEvent({
          rawEventId: rawEvent.id, userId: USER_ID, extractedAt: Date.now(),
          trigger: extracted.trigger ?? null, thought: extracted.thought ?? null,
          emotion: extracted.emotion ?? null, behavior: extracted.behavior ?? null,
          rewardType: extracted.reward_type ?? null, embedding: embedding ?? [], confirmed: false,
          loopType: extracted.loop_type ?? undefined,
        });
        setText("");
        onExtracted(rawEvent, structuredEvent);
      } catch (e: unknown) {
        setError(e instanceof Error ? e.message : "something went wrong");
        setProcessing(false);
      }
    },
    [processing, onExtracted]
  );

  function startVoice() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setError("Voice not supported in this browser"); return; }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(12);
    }
    finalTranscriptRef.current = "";
    const r = new SR();
    r.lang = "en-US"; r.interimResults = true; r.maxAlternatives = 1; r.continuous = true;
    r.onstart = () => setListening(true);
    r.onend = () => {
      setListening(false);
      const t = finalTranscriptRef.current.trim();
      if (t) { finalTranscriptRef.current = ""; setText(""); submit(t, "voice"); }
    };
    r.onerror = (e: any) => { if (e.error !== "no-speech") { setListening(false); setError("Voice recognition failed"); } };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    r.onresult = (e: any) => {
      let final = "";
      let interim = "";
      for (const result of Array.from(e.results) as any[]) {
        if (result.isFinal) final += result[0].transcript;
        else interim += result[0].transcript;
      }
      finalTranscriptRef.current = final;
      setText(final + interim);
    };
    recognitionRef.current = r;
    r.start();
  }

  function stopVoice() { recognitionRef.current?.stop(); }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(text, "text"); }
  }

  const timeLabel = (() => {
    const h = new Date().getHours();
    if (h < 12) return "morning thoughts";
    if (h < 17) return "afternoon thoughts";
    if (h < 21) return "evening thoughts";
    return "late night thoughts";
  })();

  return (
    <div className="w-full max-w-xl animate-fade-up relative z-10 mx-auto px-5 sm:px-6">
      {/* Time context */}
      <p className="animate-fade-in delay-100 text-subtle-label text-center mb-10">
        {timeLabel}
      </p>

      {/* Main prompt */}
      <div className="mb-10 text-center">
        <h1 className="text-serif-lg" style={{ color: "var(--text-3)", fontSize: "clamp(1.2rem, 4vw, 1.6rem)", fontStyle: "italic" }}>
          journal your thought flow
        </h1>
      </div>

      {/* Input card */}
      <div
        className={`glass-panel mb-10 transition-all duration-300 relative ${
          focused
            ? "border-[var(--accent)] shadow-[0_0_0_2px_var(--accent-glow),_0_8px_32px_var(--accent-glow)]"
            : "border-[var(--glass-border)]"
        }`}
        style={{ padding: "20px 20px 20px" }}
      >
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="say anything..."
          aria-label="log what just happened"
          rows={4}
          disabled={processing || listening}
          className="w-full bg-transparent border-none outline-none resize-none text-[var(--text)] text-[0.95rem] leading-[1.8] mb-3"
          style={{
            fontFamily: "Lora, serif",
            fontStyle: text ? "normal" : "italic",
            caretColor: "var(--accent)"
          }}
        />

        {/* Action row inside card */}
        <div className="flex items-center justify-between border-t border-[var(--border)]" style={{ paddingTop: "16px" }}>
          <div className="flex items-center gap-3">
            {/* Voice button */}
            <button
              onClick={listening ? stopVoice : startVoice}
              disabled={processing}
              title={listening ? "stop" : "voice input"}
              aria-label={listening ? "stop voice input" : "start voice input"}
              className={`relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                listening
                  ? "bg-[var(--accent-glow)] border-2 border-[var(--accent)] text-[var(--accent)] shadow-[0_0_15px_var(--accent-glow)]"
                  : "bg-[var(--bg-2)] border border-[var(--border)] text-[var(--text-3)] hover:text-[var(--accent)] hover:border-[var(--accent-glow)]"
              }`}
            >
              {listening && (
                <>
                  <span className="absolute -inset-[6px] rounded-full border border-[var(--accent)] opacity-60" style={{ animation: "pulse-ring 1.8s ease-out infinite" }} />
                  <span className="absolute -inset-[12px] rounded-full border border-[var(--accent)] opacity-30" style={{ animation: "pulse-ring-2 1.8s ease-out 0.4s infinite" }} />
                </>
              )}
              <MicIcon />
            </button>

            {listening && (
              <span className="text-[0.72rem] text-[var(--accent-2)] font-medium tracking-wide" style={{ animation: "breathe 1.2s ease-in-out infinite" }}>
                listening...
              </span>
            )}
            {processing && (
              <span className="text-[0.72rem] text-[var(--text-3)]" style={{ animation: "breathe 1.5s ease-in-out infinite" }}>
                reading...
              </span>
            )}
          </div>

          {text.trim() && !processing && (
            <button
              onClick={() => submit(text, "text")}
              className="btn-primary animate-pop-in"
              style={{ padding: "10px 20px" }}
            >
              log it
            </button>
          )}
          {!text.trim() && !processing && !listening && (
            <span className="text-subtle-label opacity-40">↵ enter</span>
          )}
        </div>
      </div>

      {/* Quick taps */}
      <div>
        <p className="text-subtle-label text-center mb-5" style={{ marginTop: "32px" }}>
          or tap one
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {QUICK_TAPS.map((tap) => (
            <QuickTapButton key={tap} label={tap} disabled={processing} onTap={() => submit(tap, "quick_tap")} />
          ))}
        </div>
      </div>

      {error && (
        <p className="animate-fade-in mt-6 text-[var(--red)] text-[0.75rem] text-center bg-[var(--red)]/10 py-2 rounded-lg">
          {error}
        </p>
      )}
    </div>
  );
}

function QuickTapButton({ label, disabled, onTap }: { label: string; disabled: boolean; onTap: () => void }) {
  function handleClick() {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(12);
    }
    onTap();
  }
  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={`btn-secondary ${disabled ? "opacity-40" : ""}`}
    >
      {label}
    </button>
  );
}

function MicIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

