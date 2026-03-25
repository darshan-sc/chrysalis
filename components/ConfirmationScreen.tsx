"use client";

import { useState, useEffect } from "react";
import { db, confirmStructuredEvent, saveIntervention, USER_ID } from "@/lib/db";
import { runLoopDetection, findMatchingLoop } from "@/lib/loops";
import type { RawEvent, StructuredEvent, Loop, Intervention } from "@/lib/db";

interface ConfidenceField { value: string; confidence: number; }
interface Props {
  rawEvent: RawEvent;
  extracted: Partial<StructuredEvent>;
  onIntervention: (intervention: Intervention, loop: Loop, skippable?: boolean) => void;
  onDone: (message?: string) => void;
}

const FIELD_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  trigger:    { label: "trigger",  color: "var(--blue)",     bg: "var(--blue-muted)" },
  emotion:    { label: "felt",     color: "var(--accent-2)", bg: "var(--accent-muted)" },
  behavior:   { label: "did",      color: "var(--violet)",   bg: "var(--violet-muted)" },
  thought:    { label: "thought",  color: "var(--text-3)",   bg: "transparent" },
  rewardType: { label: "reward",   color: "var(--green)",    bg: "var(--green-muted)" },
};

export default function ConfirmationScreen({ rawEvent, extracted, onIntervention, onDone }: Props) {
  const [fields, setFields] = useState(() => buildFields(extracted));
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [patternHint, setPatternHint] = useState(false);
  const [beatPhase, setBeatPhase] = useState<"beat" | "full">(() => 
    (extracted.emotion?.confidence ?? 0) >= 0.70 ? "beat" : "full"
  );

  useEffect(() => {
    if (beatPhase === "beat") {
      const t = setTimeout(() => setBeatPhase("full"), 1500);
      return () => clearTimeout(t);
    }
  }, [beatPhase]);

  const visibleFields = Object.entries(fields).filter(
    ([, v]) => v !== null && (v as ConfidenceField).confidence >= 0.55
  );

  async function handleConfirm() {
    setLoading(true);
    if (extracted.id) {
      await confirmStructuredEvent(extracted.id, {
        trigger: fields.trigger ?? undefined, thought: fields.thought ?? undefined,
        emotion: fields.emotion ?? undefined, behavior: fields.behavior ?? undefined,
        rewardType: fields.rewardType ?? undefined,
      });
    }
    try {
      const loops = await runLoopDetection();
      const match = findMatchingLoop(loops, extracted.embedding ?? []);
      if (match && match.frequency >= 3) {
        const others = await db.structuredEvents.where("userId").equals(USER_ID).toArray();
        const loopEvents = others
            .filter((e: StructuredEvent) => e.loopType && e.loopType === extracted.loopType)
            .sort((a,b) => b.extractedAt - a.extractedAt)
            .slice(1, 3);
        const rawEventIds = loopEvents.map(e => e.rawEventId);
        const rawEvents = (await db.rawEvents.bulkGet(rawEventIds)).filter(x => !!x);
        const historyText = rawEvents.map(r => r!.rawText).join("\n---\n");

        const res = await fetch("/api/intervene", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ loop: match, event: rawEvent, history: historyText }),
        });
        if (res.ok) {
          const { type, content } = await res.json();
          const intervention = await saveIntervention({
            userId: USER_ID, loopId: match.id, createdAt: Date.now(),
            type, content, dismissed: false, actedOn: false,
          });
          onIntervention(intervention, match, match.frequency > 3);
          return;
        }
      }

      if (extracted.loopType) {
        const others = await db.structuredEvents.where("userId").equals(USER_ID).toArray();
        const matches = others.filter(e => e.loopType === extracted.loopType);
        if (matches.length === 2) {
          setPatternHint(true);
          setLoading(false);
          setTimeout(() => onDone("logged."), 2800);
          return;
        }
      }
    } catch (err) { console.error("[confirm] loop detection failed:", err); }
    onDone("logged.");
  }

  function startEdit(key: string, val: string) { setEditingKey(key); setEditValue(val); }
  function saveEdit(key: string) {
    if (editValue.trim()) setFields(p => ({ ...p, [key]: { value: editValue.trim(), confidence: 1 } }));
    setEditingKey(null);
  }

  return (
    <div className="w-full max-w-xl animate-fade-up relative z-10 px-5 sm:px-6">
      {beatPhase === "beat" ? (
        <div 
          className="flex flex-col items-center justify-center h-[300px] cursor-pointer animate-fade-in"
          onClick={() => setBeatPhase("full")}
        >
          <span className="font-serif text-[2.2rem] pb-10 italic" style={{ color: "var(--accent-2)" }}>
            {extracted.emotion?.value}
          </span>
        </div>
      ) : (
        <>
      {/* Quote */}
      <div className="animate-fade-up mb-8">
        <p className="text-subtle-label mb-3">
          you said
        </p>
        <div className="glass-panel p-5 pb-6">
          <p className="font-serif italic text-[0.95rem] leading-[1.6] text-[var(--text-2)]">
            &ldquo;{rawEvent.rawText}&rdquo;
          </p>
        </div>
      </div>

      {/* Extracted fields */}
      {visibleFields.length > 0 ? (
        <div className="animate-fade-up delay-100 mb-8">
          <p className="text-subtle-label mb-3">
            I heard
          </p>
          <div className="glass-panel overflow-hidden">
            {visibleFields.map(([key, val], i) => {
              const field = val as ConfidenceField;
              const cfg = FIELD_CONFIG[key] ?? { label: key, color: "var(--text-2)", bg: "transparent" };
              const isEditing = editingKey === key;
              const isLast = i === visibleFields.length - 1;

              return (
                <div
                  key={key}
                  className={`animate-slide-in delay-${(i + 1) * 50} flex items-center gap-3 px-4 py-3`}
                  style={{
                    borderBottom: isLast ? "none" : "1px solid var(--border)",
                  }}
                >
                  <span 
                    className="text-[0.6rem] tracking-[0.06em] uppercase min-w-[50px] font-medium text-center py-1 px-2 rounded-[12px]"
                    style={{ color: cfg.color, background: cfg.bg }}
                  >
                    {cfg.label}
                  </span>

                  {isEditing ? (
                    <input
                      autoFocus
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") saveEdit(key); if (e.key === "Escape") setEditingKey(null); }}
                      onBlur={() => saveEdit(key)}
                      className="flex-1 bg-[var(--bg-3)] border-none border-b-[1.5px] px-1 py-[2px] text-[var(--text)] font-mono text-[0.85rem] outline-none"
                      style={{ borderBottomColor: cfg.color }}
                    />
                  ) : (
                    <>
                      <span className="flex-1 text-[var(--text)] text-[0.85rem] leading-snug">
                        {field.value}
                      </span>
                      <button
                        onClick={() => startEdit(key, field.value)}
                        className="text-[var(--text-4)] text-[0.62rem] bg-transparent border-none tracking-[0.06em] py-[2px] px-[6px] rounded hover:text-[var(--text-3)] hover:bg-[var(--bg-3)] transition-colors"
                      >
                        edit
                      </button>
                    </>
                  )}
                  <ConfidenceDots value={field.confidence} color={cfg.color} />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="animate-fade-in delay-100 mb-6 p-5 glass-panel text-[var(--text-3)] text-[0.8rem] italic font-serif text-center">
          couldn&apos;t extract a clear pattern — logged as-is.
        </div>
      )}

      {/* Actions */}
      <div className="animate-fade-up delay-300 flex flex-col gap-2 mt-4">
        <div className="flex gap-3 h-[48px]">
          <button
            onClick={handleConfirm} disabled={loading}
            className="flex-[2] btn-primary h-full flex items-center justify-center"
          >
            {loading ? "checking patterns..." : "looks right"}
          </button>
          <button
            onClick={() => onDone("logged.")} disabled={loading}
            className="flex-1 btn-secondary h-full flex items-center justify-center"
          >
            skip
          </button>
        </div>
        {patternHint && (
          <p className="animate-fade-in delay-300 text-[var(--text-3)] text-center text-[0.85rem] mt-2 mb-2">
            we&apos;re starting to see a pattern here.
          </p>
        )}
      </div>
      </>
      )}
    </div>
  );
}

function ConfidenceDots({ value, color }: { value: number; color: string }) {
  return (
    <div title={`${Math.round(value * 100)}% confidence`} className="flex gap-[3px] shrink-0 pointer-events-none">
      {[0.85, 0.65, 0.45].map((t, i) => (
        <div key={i} className="w-[5px] h-[5px] rounded-full transition-colors duration-200" style={{
          background: value >= t ? color : "var(--border-2)",
          opacity: value >= t ? 0.9 : 0.4,
          boxShadow: value >= t ? `0 0 6px ${color}` : "none"
        }} />
      ))}
    </div>
  );
}

function buildFields(e: Partial<StructuredEvent>) {
  return {
    emotion: e.emotion ?? null, trigger: e.trigger ?? null,
    behavior: e.behavior ?? null, thought: e.thought ?? null,
    rewardType: e.rewardType ?? null,
  };
}

