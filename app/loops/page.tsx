"use client";

import { useState, useEffect } from "react";
import Nav from "@/components/Nav";
import IdentityRecap from "@/components/IdentityRecap";
import LoopChainViz from "@/components/LoopChainViz";
import { db } from "@/lib/db";
import { runLoopDetection } from "@/lib/loops";
import type { Loop, Intervention } from "@/lib/db";

export default function LoopsPage() {
  const [loops, setLoops] = useState<Loop[]>([]);
  const [loading, setLoading] = useState(true);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [interventions, setInterventions] = useState<Record<string, Intervention[]>>({});
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => { loadLoops(); }, []);

  async function loadLoops() {
    const all = await db.loops.where("userId").equals("local-user").toArray();
    setLoops(all.filter((l) => !l.archived).sort((a, b) => b.frequency - a.frequency));

    const allInterventions = await db.interventions.where("userId").equals("local-user").toArray();
    const byLoop: Record<string, Intervention[]> = {};
    for (const iv of allInterventions) {
      if (!byLoop[iv.loopId]) byLoop[iv.loopId] = [];
      byLoop[iv.loopId].push(iv);
    }
    for (const id of Object.keys(byLoop)) {
      byLoop[id].sort((a, b) => b.createdAt - a.createdAt);
    }
    setInterventions(byLoop);

    setLoading(false);
  }

  async function reanalyze() {
    setReanalyzing(true);
    await runLoopDetection();
    await loadLoops();
    setReanalyzing(false);
  }

  async function archiveLoop(id: string) {
    await db.loops.update(id, { archived: true });
    setLoops((prev) => prev.filter((l) => l.id !== id));
  }

  async function shareLoop(loop: Loop) {
    const shareUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/loops/${loop.id}?name=${encodeURIComponent(loop.name)}&rate=${loop.metrics?.interruptionRate ?? 0}&freq=${loop.frequency}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(loop.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error("Failed to copy link:", err);
    }
  }

  const maxFreq = loops.length > 0 ? Math.max(...loops.map((l) => l.frequency)) : 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh", background: "var(--bg)" }}>
      <Nav />
      <main style={{ flex: 1, padding: "40px 20px 64px", maxWidth: "640px", margin: "0 auto", width: "100%" }}>

        {/* Header */}
        <div className="animate-fade-up" style={{ marginBottom: "32px" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: "6px" }}>
            <h2 style={{
              fontFamily: "Lora, serif",
              fontStyle: "italic",
              fontSize: "1.6rem",
              fontWeight: 400,
              color: "var(--text)",
            }}>
              your loops
            </h2>
          {!loading && loops.length > 0 && (
            <button
              onClick={reanalyze}
              disabled={reanalyzing}
              style={{
                color: reanalyzing ? "var(--text-4)" : "var(--accent)",
                fontSize: "0.65rem",
                letterSpacing: "0.08em",
                background: "none",
                border: "none",
                opacity: reanalyzing ? 0.5 : 1,
                transition: "opacity 0.2s",
              }}
            >
              {reanalyzing ? "analyzing..." : "re-analyze"}
            </button>
          )}
          </div>
          {!loading && loops.length > 0 && (
            <p style={{ color: "var(--text-4)", fontSize: "0.65rem", letterSpacing: "0.06em" }}>
              {loops.length} pattern{loops.length !== 1 ? "s" : ""} detected
            </p>
          )}
        </div>

        {/* Loading */}
        {loading && (
          <p style={{ color: "var(--text-4)", fontSize: "0.78rem", animation: "breathe 1.5s ease-in-out infinite" }}>
            loading...
          </p>
        )}

        {/* Empty state */}
        {!loading && loops.length === 0 && <EmptyLoopsState />}

        {/* Identity recap — shown for the most-interrupted loop once it has traction */}
        {(() => {
          const recapLoop = loops.find(l => (l.metrics?.interruptionRate ?? 0) > 0 && l.frequency >= 3);
          return recapLoop ? <IdentityRecap loop={recapLoop} /> : null;
        })()}

        {/* Loop cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {loops.map((loop, i) => {
            const rewireScore = Math.round((loop.metrics?.interruptionRate ?? 0) * 100);
            const isExpanded = expanded === loop.id;
            const freqRatio = loop.frequency / maxFreq;
            const accentOpacity = 0.3 + freqRatio * 0.7;

            return (
              <div
                key={loop.id}
                className={`animate-fade-up delay-${Math.min(i * 100 + 100, 500)}`}
                style={{
                  background: "var(--bg-2)",
                  border: "1px solid var(--border)",
                  borderTop: `2px solid rgba(224,88,120,${accentOpacity})`,
                  borderRadius: "14px",
                  overflow: "hidden",
                  transition: "border-color 0.2s",
                  boxShadow: "0 2px 12px rgba(100,80,180,0.06)",
                }}
              >
                {/* Collapsed header */}
                <button
                  onClick={() => setExpanded(isExpanded ? null : loop.id)}
                  style={{
                    width: "100%",
                    padding: "18px 18px 18px 16px",
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    background: "none",
                    border: "none",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      fontFamily: "Lora, serif",
                      fontSize: "0.95rem",
                      color: "var(--text)",
                      marginBottom: "5px",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}>
                      {loop.name}
                    </p>
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      <span style={{ color: "var(--text-3)", fontSize: "0.65rem" }}>
                        ×{loop.frequency}
                      </span>
                                {rewireScore > 0 && (
                        <span style={{
                          color: "var(--green)",
                          fontSize: "0.65rem",
                          display: "flex",
                          alignItems: "center",
                          gap: "5px",
                        }}>
                          <span style={{
                            display: "inline-block", width: 4, height: 4, borderRadius: "50%",
                            background: "var(--green)",
                          }} />
                          {rewireScore >= 50 ? "groove shifting" : "rewiring started"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Rewire bar */}
                  <div style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                    flexShrink: 0,
                  }}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <div key={j} style={{
                        width: 24,
                        height: 2,
                        borderRadius: 1,
                        background: j < Math.round(rewireScore / 20)
                          ? "var(--green)"
                          : "var(--border)",
                        transition: "background 0.3s",
                      }} />
                    ))}
                  </div>

                  <span style={{
                    color: "var(--text-4)",
                    fontSize: "0.65rem",
                    transform: isExpanded ? "rotate(180deg)" : "none",
                    transition: "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
                    display: "inline-block",
                    flexShrink: 0,
                  }}>
                    ↓
                  </span>
                </button>

                {/* Expanded detail */}
                {isExpanded && (
                  <div style={{
                    borderTop: "1px solid var(--border)",
                    padding: "20px 18px 18px 16px",
                    animation: "fade-up 0.3s cubic-bezier(0.22, 1, 0.36, 1) forwards",
                  }}>
                    {/* Loop chain */}
                    {(loop.patterns.triggers[0] || loop.patterns.emotions[0] || loop.patterns.behaviors[0]) && (
                      <div style={{ marginBottom: "20px" }}>
                        <p style={{
                          color: "var(--text-4)",
                          fontSize: "0.58rem",
                          letterSpacing: "0.12em",
                          textTransform: "uppercase",
                          marginBottom: "14px",
                        }}>
                          chain
                        </p>
                        <LoopChainViz trigger={loop.patterns.triggers[0]} emotion={loop.patterns.emotions[0]} behavior={loop.patterns.behaviors[0]} />
                      </div>
                    )}

                    {/* Pattern tags */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginBottom: "18px" }}>
                      {[
                        { key: "triggers",  vals: loop.patterns.triggers,  color: "var(--blue)" },
                        { key: "emotions",  vals: loop.patterns.emotions,  color: "var(--accent-2)" },
                        { key: "behaviors", vals: loop.patterns.behaviors, color: "var(--text-2)" },
                        { key: "thoughts",  vals: loop.patterns.thoughts,  color: "var(--text-3)" },
                      ].filter(({ vals }) => vals.length > 0).map(({ key, vals, color }) => (
                        <div key={key}>
                          <p style={{
                            color: "var(--text-4)",
                            fontSize: "0.58rem",
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            marginBottom: "6px",
                          }}>
                            {key}
                          </p>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            {vals.map((v) => (
                              <span key={v} style={{
                                padding: "4px 10px",
                                background: "var(--bg-3)",
                                border: `1px solid var(--border)`,
                                borderBottom: `1px solid ${color}`,
                                borderRadius: "8px",
                                color: "var(--text-2)",
                                fontSize: "0.7rem",
                              }}>
                                {v}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Interventions */}
                    {(() => {
                      const ivs = interventions[loop.id];
                      if (!ivs?.length) return null;
                      const latest = ivs[0];
                      const rest = ivs.slice(1);
                      const isHistoryOpen = expandedHistory === loop.id;
                      return (
                        <div style={{ marginBottom: "18px" }}>
                          <p style={{
                            color: "var(--text-4)",
                            fontSize: "0.58rem",
                            letterSpacing: "0.12em",
                            textTransform: "uppercase",
                            marginBottom: "10px",
                          }}>
                            last intervention
                          </p>
                          <InterventionEntry iv={latest} />
                          {rest.length > 0 && (
                            <>
                              <button
                                onClick={() => setExpandedHistory(isHistoryOpen ? null : loop.id)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: "var(--text-4)",
                                  fontSize: "0.62rem",
                                  marginTop: "10px",
                                  cursor: "pointer",
                                  display: "block",
                                  transition: "color 0.15s",
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.color = "var(--text-3)")}
                                onMouseLeave={(e) => (e.currentTarget.style.color = "var(--text-4)")}
                              >
                                {isHistoryOpen ? "↑ hide" : `↓ ${rest.length} more`}
                              </button>
                              {isHistoryOpen && (
                                <div style={{ marginTop: "8px", display: "flex", flexDirection: "column", gap: "10px" }}>
                                  {rest.map((iv) => (
                                    <InterventionEntry key={iv.id} iv={iv} truncate />
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })()}

                    <div style={{ display: "flex", gap: "16px" }}>
                      <button
                        onClick={() => shareLoop(loop)}
                        style={{
                          color: copiedId === loop.id ? "var(--green)" : "var(--accent)",
                          fontSize: "0.62rem",
                          letterSpacing: "0.08em",
                          background: "none",
                          border: "none",
                          transition: "color 0.15s",
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => {
                          if (copiedId !== loop.id) {
                            e.currentTarget.style.color = "var(--accent)";
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (copiedId !== loop.id) {
                            e.currentTarget.style.color = "var(--accent)";
                          }
                        }}
                      >
                        {copiedId === loop.id ? "link copied" : "share"}
                      </button>
                      <button
                        onClick={() => archiveLoop(loop.id)}
                        style={{
                          color: "var(--text-4)",
                          fontSize: "0.62rem",
                          letterSpacing: "0.08em",
                          background: "none",
                          border: "none",
                          transition: "color 0.15s",
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => ((e.currentTarget.style.color = "var(--text-3)"))}
                        onMouseLeave={(e) => ((e.currentTarget.style.color = "var(--text-4)"))}
                      >
                        archive
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}



function relativeDate(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(diff / 3600000);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

function InterventionEntry({ iv, truncate }: { iv: Intervention; truncate?: boolean }) {
  const response = iv.actedOn
    ? { text: "tried it", color: "var(--green)" }
    : iv.dismissed
    ? { text: "passed", color: "var(--text-4)" }
    : { text: "not yet", color: "var(--text-4)" };

  const content = truncate && iv.content.length > 80
    ? iv.content.slice(0, 80).trimEnd() + "…"
    : iv.content;

  return (
    <div style={{
      padding: "12px 14px",
      background: "var(--bg-3)",
      borderRadius: "10px",
      borderLeft: `2px solid ${response.color}`,
    }}>
      <p style={{
        fontFamily: "Lora, serif",
        fontStyle: "italic",
        fontSize: "0.88rem",
        color: "var(--text-2)",
        lineHeight: 1.6,
        marginBottom: "8px",
        whiteSpace: "pre-wrap",
      }}>
        {content}
      </p>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          fontSize: "0.62rem",
          color: response.color,
        }}>
          <span style={{
            width: 5, height: 5, borderRadius: "50%",
            background: response.color, display: "inline-block",
          }} />
          {response.text}
        </span>
        <span style={{ color: "var(--text-4)", fontSize: "0.62rem" }}>
          {relativeDate(iv.createdAt)}
        </span>
      </div>
    </div>
  );
}

function EmptyLoopsState() {
  const [totalEvents, setTotalEvents] = useState(0);
  const [ghostTypes, setGhostTypes] = useState<{name: string, count: number}[]>([]);

  useEffect(() => {
    async function load() {
      const all = await db.structuredEvents.where("userId").equals("local-user").toArray();
      setTotalEvents(all.length);
      
      const counts = all.reduce((acc, e) => {
        if (e.loopType) acc[e.loopType] = (acc[e.loopType] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      const ghosts = Object.entries(counts).filter(([, c]) => c === 2).map(([n, c]) => ({name: n, count: c}));
      setGhostTypes(ghosts);
    }
    load();
  }, []);

  if (totalEvents === 0) {
    return (
      <div className="animate-fade-in text-center py-10 mt-6">
        <div className="relative w-[5rem] h-[5rem] mx-auto mb-10">
          <svg viewBox="0 0 100 50" width="100%" height="100%" className="absolute inset-0 mx-auto" style={{ stroke: "var(--accent)", opacity: 0.6 }}>
            <path 
              d="M30 25 C30 15, 45 15, 50 25 C55 35, 70 35, 70 25 C70 15, 55 15, 50 25 C45 35, 30 35, 30 25 Z" 
              fill="none" strokeWidth="2.5" 
              strokeDasharray="120" style={{ animation: "dash 3s linear infinite" }}
            />
          </svg>
          <style>{`@keyframes dash { to { stroke-dashoffset: -240; } }`}</style>
        </div>
        <p className="font-serif italic text-[var(--text-1)] text-[1.4rem] mb-4">chrysalis is listening.</p>
        <p className="text-[var(--text-3)] font-mono text-[0.85rem] max-w-[28ch] mx-auto leading-[1.8]">
          log what just happened and the system will start to find what&apos;s underneath it.
        </p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in text-center py-10 mt-6">
      <div className="relative w-[5rem] h-[5rem] mx-auto mb-10">
        <svg viewBox="0 0 100 50" width="100%" height="100%" className="absolute inset-0 mx-auto" style={{ stroke: "var(--accent)", opacity: 0.6 }}>
          <path 
            d="M30 25 C30 15, 45 15, 50 25 C55 35, 70 35, 70 25 C70 15, 55 15, 50 25 C45 35, 30 35, 30 25 Z" 
            fill="none" strokeWidth="2.5" 
            strokeDasharray="120" style={{ animation: "dash 3s linear infinite" }}
          />
        </svg>
        <style>{`@keyframes dash { to { stroke-dashoffset: -240; } }`}</style>
      </div>
      <p className="text-[var(--text-1)] text-[1.1rem] mb-2 font-medium bg-[var(--bg-3)] inline-block px-4 py-1.5 rounded-full">{totalEvents} thread{totalEvents!==1?'s':''} captured.</p>
      <p className="text-[var(--text-3)] text-[0.85rem] mb-12">the pattern takes shape at 3.</p>

      {ghostTypes.map(g => (
        <div key={g.name} className="animate-fade-up text-left relative overflow-hidden rounded-[14px] p-6 mb-4" style={{ background: "rgba(255,255,255,0.02)", border: "1px dashed var(--border-2)" }}>
          <div className="flex items-center gap-3 opacity-30">
            <p className="font-serif italic text-[1.05rem] text-[var(--text-1)] flex-1">{g.name}</p>
            <span className="text-[var(--text-4)] text-[0.65rem]">×{g.count}</span>
          </div>
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-[var(--text)] text-[0.8rem] italic font-serif opacity-80">one more thread and it crystallizes</span>
          </div>
        </div>
      ))}
    </div>
  );
}
