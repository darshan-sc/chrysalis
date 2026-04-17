"use client";

import { useEffect, useState } from "react";
import { db, exportAllData } from "@/lib/db";

const BACKUP_NUDGE_SHOWN_KEY = "chrysalis.backupNudgeShown";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function BackupNudge() {
  const [show, setShow] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    async function check() {
      // Check localStorage first
      if (typeof window !== "undefined" && localStorage.getItem(BACKUP_NUDGE_SHOWN_KEY) === "true") {
        return;
      }

      try {
        // Get first raw event
        const firstEvent = await db.rawEvents.orderBy("timestamp").first();
        if (!firstEvent) return; // No events yet

        const now = Date.now();
        const age = now - firstEvent.timestamp;

        if (age >= SEVEN_DAYS_MS) {
          setShow(true);
        }
      } catch {
        // Silently fail if DB access errors
      }
    }

    check();
  }, []);

  async function handleDownload() {
    setDownloading(true);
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

      // Mark as shown after successful download
      if (typeof window !== "undefined") {
        localStorage.setItem(BACKUP_NUDGE_SHOWN_KEY, "true");
      }
      setShow(false);
    } finally {
      setDownloading(false);
    }
  }

  function handleRemindLater() {
    if (typeof window !== "undefined") {
      localStorage.setItem(BACKUP_NUDGE_SHOWN_KEY, "true");
    }
    setShow(false);
  }

  if (!show) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: "20px",
        left: "20px",
        right: "20px",
        maxWidth: "320px",
        background: "var(--bg-2)",
        border: "1px solid var(--border)",
        borderRadius: "12px",
        padding: "16px",
        zIndex: 50,
        boxShadow: "0 4px 12px rgba(0, 0, 0, 0.08)",
        animation: "fadeIn 0.3s ease-out",
      }}
    >
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          @keyframes fadeIn {
            from { opacity: 1; }
            to { opacity: 1; }
          }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <p
        style={{
          color: "var(--text)",
          fontSize: "0.85rem",
          lineHeight: 1.5,
          marginBottom: "12px",
          whiteSpace: "pre-wrap",
        }}
      >
        your data lives only on this device.
        <br />
        download a backup?
      </p>

      <div style={{ display: "flex", gap: "8px" }}>
        <button
          onClick={handleDownload}
          disabled={downloading}
          style={{
            flex: 1,
            padding: "8px 12px",
            background: "var(--accent)",
            border: "none",
            borderRadius: "8px",
            color: "white",
            fontSize: "0.75rem",
            letterSpacing: "0.06em",
            cursor: "pointer",
            opacity: downloading ? 0.7 : 1,
          }}
        >
          {downloading ? "downloading..." : "download"}
        </button>
        <button
          onClick={handleRemindLater}
          style={{
            flex: 1,
            padding: "8px 12px",
            background: "transparent",
            border: "1px solid var(--border)",
            borderRadius: "8px",
            color: "var(--text-2)",
            fontSize: "0.75rem",
            letterSpacing: "0.06em",
            cursor: "pointer",
          }}
        >
          later
        </button>
      </div>
    </div>
  );
}
