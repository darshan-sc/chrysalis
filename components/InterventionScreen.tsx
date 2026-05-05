"use client";

import { useState, useEffect } from "react";
import { db, saveReinforcementEvent, USER_ID } from "@/lib/db";
import type { Loop, Intervention } from "@/lib/db";

interface Props { intervention: Intervention; loop: Loop; onDone: (message?: string) => void; }

export default function InterventionScreen({ intervention, loop, onDone }: Props) {
  const [loading, setLoading] = useState(false);
  const rewireScore = Math.round((loop.metrics?.interruptionRate ?? 0) * 100);
  const [showCue, setShowCue] = useState(true);
  const [cueVisible, setCueVisible] = useState(true);

  useEffect(() => {
    const t1 = setTimeout(() => setCueVisible(false), 1300);
    const t2 = setTimeout(() => setShowCue(false),    1800);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  async function handleAct() {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(40);
    }
    setLoading(true);
    await db.interventions.update(intervention.id, { actedOn: true });
    await saveReinforcementEvent({
      userId: USER_ID, loopId: loop.id, timestamp: Date.now(),
      triggered: true, interrupted: true, newBehaviorExecuted: true,
      interventionId: intervention.id,
    });
    onDone("new groove.");
  }

  async function handleDismiss() {
    await db.interventions.update(intervention.id, { dismissed: true });
    await saveReinforcementEvent({
      userId: USER_ID, loopId: loop.id, timestamp: Date.now(),
      triggered: true, interrupted: false, newBehaviorExecuted: false,
      interventionId: intervention.id,
    });
    onDone("logged.");
  }

  if (showCue) {
    return (
      <div
        className="w-full max-w-xl animate-fade-in relative z-10 px-5 sm:px-6 flex items-center justify-center h-[300px]"
        style={{ opacity: cueVisible ? 1 : 0, transition: "opacity 0.5s ease" }}
      >
        <p className="text-[var(--text-3)] text-center text-[0.85rem]">
          notice where you feel it.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl animate-fade-up relative z-10 px-5 sm:px-6">
      {/* Loop pill */}
      <div className="animate-fade-in mb-2 sm:text-left">
        <span className="font-serif italic text-[var(--text-4)] text-[0.85rem]">
          re: {loop.name.toLowerCase()}
        </span>
      </div>

      {/* Intervention text */}
      <div className="animate-fade-up delay-150 py-8 relative">
        <p className="font-serif text-[1.25rem] leading-[1.6] text-[var(--text-1)] whitespace-pre-wrap">
          {intervention.content}
        </p>
      </div>

      {/* Rewiring dots */}
      <div className="animate-fade-up delay-250 mb-10 flex items-center gap-3">
        <div className="flex gap-[6px]">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="w-[6px] h-[6px] rounded-full" style={{
              background: i < Math.round(rewireScore / 20) ? "var(--accent)" : "var(--border-2)"
            }} />
          ))}
        </div>
        <span className="text-[var(--text-3)] text-[0.7rem]">
          rewiring in progress
        </span>
      </div>

      {/* Actions */}
      <div className="animate-fade-up delay-300 flex items-center gap-6">
        <button
          onClick={handleAct}
          disabled={loading}
          aria-label="mark intervention as attempted"
          className="btn-primary py-2.5 px-6 text-[0.85rem]"
        >
          {loading ? "saving..." : "I tried"}
        </button>
        <button
          onClick={handleDismiss}
          aria-label="dismiss intervention"
          className="text-[var(--text-3)] text-[0.85rem] hover:underline bg-transparent border-none"
        >
          not ready
        </button>
      </div>
    </div>
  );
}

