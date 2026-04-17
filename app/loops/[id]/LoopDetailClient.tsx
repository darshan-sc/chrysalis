"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Nav from "@/components/Nav";
import LoopChainViz from "@/components/LoopChainViz";
import { db, type Loop } from "@/lib/db";

interface LoopDetailClientProps {
  loopId: string;
}

export default function LoopDetailClient({ loopId }: LoopDetailClientProps) {
  const router = useRouter();
  const [loop, setLoop] = useState<Loop | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadLoop() {
      try {
        const l = await db.loops.get(loopId);
        if (!l) {
          router.replace("/loops");
          return;
        }
        setLoop(l);
      } catch (err) {
        console.error("Failed to load loop:", err);
        router.replace("/loops");
      } finally {
        setIsLoading(false);
      }
    }

    loadLoop();
  }, [loopId, router]);

  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: "100dvh",
          background: "var(--bg)",
        }}
      >
        <Nav />
        <main
          style={{
            flex: 1,
            padding: "40px 20px",
            maxWidth: "640px",
            margin: "0 auto",
            width: "100%",
          }}
        >
          <p
            style={{
              color: "var(--text-4)",
              fontSize: "0.78rem",
              animation: "breathe 1.5s ease-in-out infinite",
            }}
          >
            loading...
          </p>
        </main>
      </div>
    );
  }

  if (!loop) {
    return null;
  }

  const rewireScore = Math.round((loop.metrics?.interruptionRate ?? 0) * 100);

  const shareUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/loops/${loop.id}?name=${encodeURIComponent(loop.name)}&rate=${loop.metrics?.interruptionRate ?? 0}&freq=${loop.frequency}`;

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100dvh",
        background: "var(--bg)",
      }}
    >
      <Nav />
      <main
        style={{
          flex: 1,
          padding: "40px 20px 64px",
          maxWidth: "640px",
          margin: "0 auto",
          width: "100%",
        }}
      >
        {/* Header with back button */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginBottom: "32px",
          }}
        >
          <button
            onClick={() => router.back()}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-4)",
              fontSize: "1.2rem",
              cursor: "pointer",
              padding: "4px",
              display: "flex",
              alignItems: "center",
            }}
          >
            ←
          </button>
          <h1
            style={{
              fontFamily: "Lora, serif",
              fontStyle: "italic",
              fontSize: "1.6rem",
              fontWeight: 400,
              color: "var(--text)",
              flex: 1,
            }}
          >
            {loop.name}
          </h1>
        </div>

        {/* Metrics card */}
        <div
          style={{
            background: "var(--bg-2)",
            border: "1px solid var(--border)",
            borderRadius: "14px",
            padding: "20px",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "20px",
            }}
          >
            <div>
              <p
                style={{
                  color: "var(--text-4)",
                  fontSize: "0.65rem",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "6px",
                }}
              >
                Times noticed
              </p>
              <p
                style={{
                  fontSize: "1.8rem",
                  color: "var(--text)",
                  fontWeight: 600,
                }}
              >
                {loop.frequency}
              </p>
            </div>
            <div>
              <p
                style={{
                  color: "var(--text-4)",
                  fontSize: "0.65rem",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: "6px",
                }}
              >
                Interruption rate
              </p>
              <p
                style={{
                  fontSize: "1.8rem",
                  color:
                    rewireScore > 0 ? "var(--green)" : "var(--text-4)",
                  fontWeight: 600,
                }}
              >
                {rewireScore}%
              </p>
            </div>
          </div>
        </div>

        {/* Share button */}
        <button
          onClick={copyShareLink}
          style={{
            width: "100%",
            padding: "12px",
            background: "var(--bg-3)",
            border: "1px solid var(--border)",
            borderRadius: "10px",
            color: copied ? "var(--green)" : "var(--accent)",
            fontSize: "0.85rem",
            cursor: "pointer",
            marginBottom: "32px",
            transition: "all 0.2s",
          }}
          onMouseEnter={(e) => {
            if (!copied) {
              e.currentTarget.style.background = "var(--bg-2)";
            }
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = "var(--bg-3)";
          }}
        >
          {copied ? "link copied" : "share loop"}
        </button>

        {/* Loop chain */}
        {(loop.patterns.triggers[0] ||
          loop.patterns.emotions[0] ||
          loop.patterns.behaviors[0]) && (
          <div style={{ marginBottom: "24px" }}>
            <p
              style={{
                color: "var(--text-4)",
                fontSize: "0.58rem",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                marginBottom: "14px",
              }}
            >
              chain
            </p>
            <LoopChainViz
              trigger={loop.patterns.triggers[0]}
              emotion={loop.patterns.emotions[0]}
              behavior={loop.patterns.behaviors[0]}
            />
          </div>
        )}

        {/* Pattern tags */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          {[
            { key: "triggers", vals: loop.patterns.triggers, color: "var(--blue)" },
            {
              key: "emotions",
              vals: loop.patterns.emotions,
              color: "var(--accent-2)",
            },
            {
              key: "behaviors",
              vals: loop.patterns.behaviors,
              color: "var(--text-2)",
            },
            { key: "thoughts", vals: loop.patterns.thoughts, color: "var(--text-3)" },
          ]
            .filter(({ vals }) => vals.length > 0)
            .map(({ key, vals, color }) => (
              <div key={key}>
                <p
                  style={{
                    color: "var(--text-4)",
                    fontSize: "0.58rem",
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    marginBottom: "10px",
                  }}
                >
                  {key}
                </p>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  {vals.map((v) => (
                    <span
                      key={v}
                      style={{
                        padding: "6px 12px",
                        background: "var(--bg-3)",
                        border: "1px solid var(--border)",
                        borderBottom: `2px solid ${color}`,
                        borderRadius: "8px",
                        color: "var(--text-2)",
                        fontSize: "0.75rem",
                      }}
                    >
                      {v}
                    </span>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </main>
    </div>
  );
}
