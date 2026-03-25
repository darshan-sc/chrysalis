"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/db";
import type { Loop } from "@/lib/db";

interface Props {
  loop: Loop;
}

export default function IdentityRecap({ loop }: Props) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    generate();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop.id]);

  async function generate() {
    setLoading(true);
    try {
      const reinforcements = await db.reinforcementEvents
        .where("loopId").equals(loop.id).toArray();

      const totalInterruptions = reinforcements.filter(r => r.interrupted).length;
      if (totalInterruptions < 2) { setLoading(false); return; }

      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const recentInterruptions = reinforcements.filter(
        r => r.interrupted && r.timestamp > sevenDaysAgo
      ).length;

      const firstEvent = await db.rawEvents
        .where("userId").equals(loop.userId).first();
      const weeksActive = firstEvent
        ? Math.max(1, Math.round((Date.now() - firstEvent.timestamp) / (7 * 24 * 60 * 60 * 1000)))
        : 1;

      const res = await fetch("/api/identity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loop, totalInterruptions, recentInterruptions, weeksActive }),
      });

      if (res.ok) {
        const { text } = await res.json();
        setText(text);
      }
    } catch {
      // non-blocking
    }
    setLoading(false);
  }

  if (loading) return null;
  if (!text) return null;

  const rewireScore = Math.round((loop.metrics?.interruptionRate ?? 0) * 100);

  return (
    <div
      className="animate-fade-up"
      style={{
        marginBottom: "28px",
        padding: "24px 24px 20px",
        background: "var(--bg-2)",
        border: "1px solid var(--border)",
        borderTop: "2px solid var(--accent-dim)",
        borderRadius: "0 0 4px 4px",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Subtle background glow */}
      <div style={{
        position: "absolute",
        top: 0, left: 0, right: 0,
        height: "80px",
        background: "linear-gradient(to bottom, var(--accent-muted), transparent)",
        pointerEvents: "none",
      }} />

      <p style={{
        color: "var(--text-4)",
        fontSize: "0.58rem",
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        marginBottom: "14px",
        position: "relative",
      }}>
        {loop.name}
      </p>

      <p style={{
        fontFamily: "Lora, serif",
        fontStyle: "italic",
        fontSize: "1rem",
        lineHeight: 1.75,
        color: "var(--text)",
        position: "relative",
        marginBottom: "18px",
      }}>
        {text}
      </p>

      {/* Progress bar */}
      {rewireScore > 0 && (
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          position: "relative",
        }}>
          <div style={{
            flex: 1,
            height: "2px",
            background: "var(--border)",
            borderRadius: 1,
            overflow: "hidden",
          }}>
            <div style={{
              width: `${rewireScore}%`,
              height: "100%",
              background: "linear-gradient(to right, var(--accent-dim), var(--accent-2))",
              borderRadius: 1,
              transition: "width 1.2s cubic-bezier(0.22, 1, 0.36, 1)",
            }} />
          </div>
          <span style={{
            color: "var(--text-3)",
            fontSize: "0.62rem",
            whiteSpace: "nowrap",
          }}>
            {rewireScore}%
          </span>
        </div>
      )}
    </div>
  );
}
