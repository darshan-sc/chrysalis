"use client";

import { useState, useEffect } from "react";
import Nav from "@/components/Nav";
import { exportAllData, clearAllData, db } from "@/lib/db";

export default function SettingsPage() {
  const [eventCount, setEventCount] = useState(0);
  const [loopCount, setLoopCount] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [clearing, setClearing] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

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
    setExporting(true);
    try {
      const data = await exportAllData();
      const backup = {
        version: 1,
        exportedAt: Date.now(),
        data,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chrysalis-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExported(true);
      setTimeout(() => setExported(false), 2000);
    } finally {
      setExporting(false);
    }
  }

  async function handleImport(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportError("");
    setImportSuccess("");

    try {
      const text = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsText(file);
      });

      const parsed = JSON.parse(text);

      if (
        parsed.version !== 1 ||
        !parsed.data ||
        typeof parsed.data !== "object"
      ) {
        setImportError("Invalid backup format or version");
        return;
      }

      const required = [
        "rawEvents",
        "structuredEvents",
        "loops",
        "reinforcementEvents",
        "interventions",
        "journalEntries",
      ];
      for (const key of required) {
        if (!Array.isArray(parsed.data[key])) {
          setImportError(`Missing or invalid data: ${key}`);
          return;
        }
      }

      const counts: Record<string, number> = {};
      const tables = [
        "rawEvents",
        "structuredEvents",
        "loops",
        "reinforcementEvents",
        "interventions",
        "journalEntries",
      ] as const;

      for (const table of tables) {
        const records = parsed.data[table] as unknown[];
        if (records.length > 0) {
          await (db[table] as any).bulkPut(records);
          counts[table] = records.length;
        }
      }

      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      setImportSuccess(`imported ${total} records.`);

      const [events, loops] = await Promise.all([
        db.rawEvents.count(),
        db.loops.count(),
      ]);
      setEventCount(events);
      setLoopCount(loops);

      if (event.target) event.target.value = "";
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to import backup";
      setImportError(msg);
    } finally {
      setImporting(false);
    }
  }

  async function handleClear() {
    if (deleteConfirmText !== "delete") return;
    setClearing(true);
    try {
      await clearAllData();
      setEventCount(0);
      setLoopCount(0);
      setCleared(true);
      setTimeout(() => setCleared(false), 2000);
    } finally {
      setClearing(false);
      setDeleteConfirmText("");
    }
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

        {/* Export & Import */}
        <Section title="backup" className="animate-fade-up delay-200">
          <p style={{ color: "var(--text-2)", fontSize: "0.8rem", marginBottom: "12px" }}>
            All your data stays in your browser. Download or restore a backup anytime.
          </p>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <button
              onClick={handleExport}
              disabled={exporting}
              style={{
                padding: "10px 18px",
                background: "var(--bg-3)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                color: "var(--text-2)",
                fontSize: "0.75rem",
                letterSpacing: "0.06em",
                opacity: exporting ? 0.5 : 1,
              }}
            >
              {exporting ? "downloading..." : exported ? "downloaded." : "download backup"}
            </button>
            <label style={{ display: "inline-block" }}>
              <input
                type="file"
                accept="application/json"
                onChange={handleImport}
                disabled={importing}
                style={{ display: "none" }}
                id="backup-import"
              />
              <button
                disabled={importing}
                onClick={() => {
                  const input = document.getElementById(
                    "backup-import"
                  ) as HTMLInputElement;
                  input?.click();
                }}
                style={{
                  padding: "10px 18px",
                  background: "var(--bg-3)",
                  border: "1px solid var(--border)",
                  borderRadius: "12px",
                  color: "var(--text-2)",
                  fontSize: "0.75rem",
                  letterSpacing: "0.06em",
                  opacity: importing ? 0.5 : 1,
                  cursor: "pointer",
                }}
              >
                {importing ? "restoring..." : "restore backup"}
              </button>
            </label>
          </div>
          {importError && (
            <p style={{ color: "var(--red)", fontSize: "0.7rem", marginTop: "8px" }}>
              {importError}
            </p>
          )}
          {importSuccess && (
            <p style={{ color: "var(--accent)", fontSize: "0.7rem", marginTop: "8px" }}>
              {importSuccess}
            </p>
          )}
        </Section>

        {/* Danger zone */}
        <Section title="danger zone" className="animate-fade-up delay-300">
          <p style={{ color: "var(--text-2)", fontSize: "0.8rem", marginBottom: "12px" }}>
            Permanently deletes all data from this device. Type "delete" to confirm.
          </p>
          <input
            type="text"
            placeholder="type delete"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 12px",
              background: "var(--bg-3)",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              color: "var(--text)",
              fontSize: "0.75rem",
              marginBottom: "12px",
              fontFamily: "IBM Plex Mono, monospace",
            }}
          />
          <button
            onClick={handleClear}
            disabled={clearing || deleteConfirmText !== "delete"}
            style={{
              padding: "10px 18px",
              background: "transparent",
              border: "1px solid var(--red)",
              borderRadius: "12px",
              color: "var(--red)",
              fontSize: "0.75rem",
              letterSpacing: "0.06em",
              opacity: clearing || deleteConfirmText !== "delete" ? 0.5 : 1,
              cursor: deleteConfirmText === "delete" ? "pointer" : "not-allowed",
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
