"use client";

import { useState, useEffect } from "react";
import Nav from "@/components/Nav";
import { exportAllData, clearAllData, db } from "@/lib/db";

export default function SettingsPage() {
  const [eventCount, setEventCount] = useState(0);
  const [loopCount, setLoopCount] = useState(0);
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    async function load() {
      const [events, loops] = await Promise.all([
        db.rawEvents.count(),
        db.loops.count(),
      ]);
      setEventCount(events);
      setLoopCount(loops);
    }
    load();
  }, []);

  async function handleExport() {
    const data = await exportAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chrysalis-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleClear() {
    if (!confirm("Delete all data? This cannot be undone.")) return;
    setClearing(true);
    await clearAllData();
    setEventCount(0);
    setLoopCount(0);
    setClearing(false);
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
  }

  return (
    <div className="flex flex-col min-h-dvh" style={{ background: "var(--bg)" }}>
      <Nav />
      <main className="flex-1 px-5 py-10 max-w-xl mx-auto w-full">
        <h2
          className="animate-fade-up mb-8"
          style={{
            fontFamily: "Lora, serif",
            fontSize: "1.5rem",
            fontWeight: 400,
            color: "var(--text)",
          }}
        >
          settings
        </h2>

        {/* Stats */}
        <Section title="data" className="animate-fade-up delay-100">
          <Row label="events logged" value={String(eventCount)} />
          <Row label="loops detected" value={String(loopCount)} />
        </Section>

        {/* Export */}
        <Section title="export" className="animate-fade-up delay-200">
          <p style={{ color: "var(--text-2)", fontSize: "0.8rem", marginBottom: "12px" }}>
            All your data stays in your browser. Export it anytime as JSON.
          </p>
          <button
            onClick={handleExport}
            style={{
              padding: "10px 18px",
              background: "var(--bg-3)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              color: "var(--text-2)",
              fontSize: "0.75rem",
              letterSpacing: "0.06em",
            }}
          >
            export as JSON
          </button>
        </Section>

        {/* Danger zone */}
        <Section title="danger zone" className="animate-fade-up delay-300">
          <p style={{ color: "var(--text-2)", fontSize: "0.8rem", marginBottom: "12px" }}>
            Deletes all events, loops, and reinforcement data from this device.
          </p>
          <button
            onClick={handleClear}
            disabled={clearing}
            style={{
              padding: "10px 18px",
              background: "transparent",
              border: "1px solid var(--red)",
              borderRadius: "12px",
              color: "var(--red)",
              fontSize: "0.75rem",
              letterSpacing: "0.06em",
              opacity: clearing ? 0.5 : 1,
            }}
          >
            {clearing ? "clearing..." : cleared ? "cleared." : "clear all data"}
          </button>
        </Section>

        {/* About */}
        <div
          className="animate-fade-up delay-400 mt-12"
          style={{
            color: "var(--text-3)",
            fontSize: "0.68rem",
            lineHeight: 1.8,
            borderTop: "1px solid var(--border)",
            paddingTop: "20px",
          }}
        >
          <p>chrysalis — behavioral loop detection</p>
          <p>data stored locally in your browser (IndexedDB)</p>
          <p>LLM processing via OpenAI API — text is sent to extract patterns</p>
        </div>
      </main>
    </div>
  );
}

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={className}
      style={{
        marginBottom: "28px",
        padding: "20px",
        background: "var(--bg-2)",
        border: "1px solid var(--border)",
        borderRadius: "14px",
      }}
    >
      <p
        style={{
          color: "var(--text-3)",
          fontSize: "0.6rem",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          marginBottom: "14px",
        }}
      >
        {title}
      </p>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "8px 0",
        borderBottom: "1px solid var(--border)",
        fontSize: "0.8rem",
      }}
    >
      <span style={{ color: "var(--text-2)" }}>{label}</span>
      <span style={{ color: "var(--text)", fontFamily: "IBM Plex Mono, monospace" }}>
        {value}
      </span>
    </div>
  );
}
