"use client";

import { useState, useEffect, useRef } from "react";
import InputScreen from "@/components/InputScreen";
import ConfirmationScreen from "@/components/ConfirmationScreen";
import InterventionScreen from "@/components/InterventionScreen";
import CheckInScreen from "@/components/CheckInScreen";
import BackupNudge from "@/components/BackupNudge";
import Nav from "@/components/Nav";
import { db, USER_ID, type RawEvent, type StructuredEvent, type Loop, type Intervention } from "@/lib/db";
import { runLoopDetection, findMatchingLoop } from "@/lib/loops";

type Stage =
  | { type: "input" }
  | { type: "confirming"; rawEvent: RawEvent; extracted: Partial<StructuredEvent> }
  | { type: "grounding"; intervention: Intervention; loop: Loop; skippable: boolean }
  | { type: "blank" }
  | { type: "intervening"; intervention: Intervention; loop: Loop }
  | { type: "done"; message: string }
  | { type: "checkin"; intervention: Intervention }
  | { type: "values_anchor"; loop: Loop; message: string };

function StageTransition({ children, stageKey }: { children: React.ReactNode, stageKey: string }) {
  const [active, setActive] = useState(false);
  useEffect(() => {
    setActive(false);
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setActive(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [stageKey]);
  return (
    <div className={`w-full flex-1 flex flex-col items-center justify-center transition-all ${active ? 'stage-enter-active' : 'stage-enter'}`}>
      {children}
    </div>
  );
}

type PrefetchResult = { type: string; content: string; loop: Loop } | null;

async function prefetchIntervention(rawEvent: RawEvent, extracted: Partial<StructuredEvent>): Promise<PrefetchResult> {
  try {
    const loops = await runLoopDetection();
    const match = findMatchingLoop(loops, extracted.embedding ?? []);
    if (!match || match.frequency < 3) return null;

    const others = await db.structuredEvents.where("userId").equals(USER_ID).toArray();
    const loopEvents = others
      .filter((e: StructuredEvent) => e.loopType && e.loopType === extracted.loopType)
      .sort((a, b) => b.extractedAt - a.extractedAt)
      .slice(1, 3);
    const rawEventIds = loopEvents.map(e => e.rawEventId);
    const rawEvents = (await db.rawEvents.bulkGet(rawEventIds)).filter(x => !!x);
    const historyText = rawEvents.map(r => r!.rawText).join("\n---\n");

    const res = await fetch("/api/intervene", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ loop: match, event: rawEvent, history: historyText }),
    });
    if (!res.ok) return null;
    const { type, content } = await res.json();
    return { type, content, loop: match };
  } catch {
    return null;
  }
}

export default function Home() {
  const [stage, setStage] = useState<Stage>({ type: "input" });
  const interventionPromiseRef = useRef<Promise<PrefetchResult>>(Promise.resolve(null));

  useEffect(() => {
    async function checkIn() {
      const interventions = await db.interventions.toArray();
      const needsCheckIn = interventions.find(i => i.checkInAt && i.checkInAt <= Date.now() && !i.checkInShown);
      if (needsCheckIn) {
        setStage({ type: "checkin", intervention: needsCheckIn });
      }
    }
    checkIn();
  }, []);

  function handleExtracted(rawEvent: RawEvent, extracted: Partial<StructuredEvent>) {
    interventionPromiseRef.current = prefetchIntervention(rawEvent, extracted);
    setStage({ type: "confirming", rawEvent, extracted });
  }

  function handleIntervention(intervention: Intervention, loop: Loop, skippable = false) {
    setStage({ type: "grounding", intervention, loop, skippable });
  }

  function handleGroundingDone(intervention: Intervention, loop: Loop) {
    setStage({ type: "blank" });
    setTimeout(() => {
      setStage({ type: "intervening", intervention, loop });
    }, 200);
  }

  async function handleDone(message = "logged.", loop?: Loop) {
    let finalMessage = message;
    if (message === "new groove.") {
        const actingEvents = await db.reinforcementEvents.where("userId").equals("local-user").toArray();
        const interruptions = actingEvents.filter(e => e.interrupted);
        if (interruptions.length === 1) {
            finalMessage = "you interrupted a pattern today.\nthat's how grooves change.";
        }
    }

    if (loop && !loop.valuesAnchorAsked && loop.frequency >= 3 && message === "new groove.") {
      setStage({ type: "values_anchor", loop, message: finalMessage });
    } else {
      setStage({ type: "done", message: finalMessage });
      setTimeout(() => setStage({ type: "input" }), 2000);
    }
  }

  return (
    <div className="flex flex-col min-h-dvh" style={{ background: "var(--bg)" }}>
      <BackupNudge />
      <Nav />
      <main className="flex-1 flex flex-col items-center justify-center px-4 pb-20 overflow-hidden">
        <StageTransition stageKey={stage.type}>
          {stage.type === "input" && (
            <InputScreen onExtracted={handleExtracted} />
          )}
          {stage.type === "checkin" && (
            <CheckInScreen intervention={stage.intervention} onDone={() => setStage({ type: "input" })} />
          )}
          {stage.type === "confirming" && (
            <ConfirmationScreen
              rawEvent={stage.rawEvent}
              extracted={stage.extracted}
              interventionPromise={interventionPromiseRef.current}
              onIntervention={handleIntervention}
              onDone={(msg) => handleDone(msg)}
            />
          )}
          {stage.type === "grounding" && (
            <GroundingPause
              skippable={stage.skippable}
              onDone={() => handleGroundingDone(stage.intervention, stage.loop)}
            />
          )}
          {stage.type === "intervening" && (
            <InterventionScreen
              intervention={stage.intervention}
              loop={stage.loop}
              onDone={(msg) => handleDone(msg, stage.loop)}
            />
          )}
          {stage.type === "values_anchor" && (
             <ValuesAnchorScreen loop={stage.loop} onDone={() => handleDone("saved.")} />
          )}
          {stage.type === "done" && (
            <div className="animate-fade-in animate-drift-up" style={{ textAlign: "center" }}>
              <p style={{
                color: "var(--text-1)",
                fontFamily: "Lora, serif",
                fontStyle: "italic",
                fontSize: "1.1rem",
                whiteSpace: "pre-wrap",
                lineHeight: 1.6
              }}>
                {stage.message}
              </p>
            </div>
          )}
        </StageTransition>
      </main>
    </div>
  );
}

function ValuesAnchorScreen({ loop, onDone }: { loop: Loop, onDone: () => void }) {
  const [val, setVal] = useState("");
  async function save() {
    await db.loops.update(loop.id, { valuesAnchor: val.trim() || null, valuesAnchorAsked: true });
    if (val.trim()) {
      await db.journalEntries.add({
        id: crypto.randomUUID(), userId: "local-user", createdAt: Date.now(),
        prompt: "what does this pattern keep getting in the way of?", response: val.trim(),
        entryType: "values_anchor", linkedLoopId: loop.id
      });
    }
    onDone();
  }
  return (
    <div className="w-full max-w-md animate-fade-up text-center px-5">
      <p className="text-[var(--text-3)] mb-4 font-serif italic text-[0.9rem]">one thing:</p>
      <h2 className="text-[var(--text-1)] text-[1.15rem] leading-[1.6] font-serif mb-8">what does this pattern keep getting in the way of?</h2>
      <input autoFocus value={val} onChange={e => setVal(e.target.value)} onKeyDown={e => e.key === "Enter" && save()} placeholder="e.g. being someone I trust" className="w-full bg-transparent border-b border-[var(--border-2)] focus:border-[var(--accent)] text-center text-[1.05rem] py-2 mb-10 outline-none text-[var(--text)] font-serif italic transition-colors" />
      <div className="flex justify-center gap-6 items-center">
        <button onClick={() => save()} className="btn-primary py-2 px-6">save it</button>
        <button onClick={() => save()} className="text-[var(--text-4)] text-[0.8rem] hover:underline bg-transparent border-none">skip</button>
      </div>
    </div>
  );
}

function GroundingPause({ onDone, skippable }: { onDone: () => void; skippable: boolean }) {
  const [phase, setPhase] = useState<"breathe" | "hold" | "ready">("breathe");
  const [textVisible, setTextVisible] = useState(true);

  useEffect(() => {
    const timers = [
      setTimeout(() => setTextVisible(false),                    1200),
      setTimeout(() => { setPhase("hold");  setTextVisible(true); }, 1450),
      setTimeout(() => setTextVisible(false),                    2650),
      setTimeout(() => { setPhase("ready"); setTextVisible(true); }, 2900),
      setTimeout(() => onDone(),                                 4000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  return (
    <div className="animate-fade-in" style={{ textAlign: "center", maxWidth: 320 }}>
      {/* Breathing circle — pulse ring is a separate element so stopping it doesn't snap the container */}
      <div style={{ marginBottom: "32px", display: "flex", justifyContent: "center" }}>
        <div style={{
          position: "relative",
          width: 52,
          height: 52,
          borderRadius: "50%",
          border: "1px solid var(--border-2)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transition: "border-color 0.8s ease",
          borderColor: phase === "ready" ? "var(--accent-dim)" : "var(--border-2)",
        }}>
          {/* Pulse ring fades out rather than snapping off */}
          <div style={{
            position: "absolute",
            inset: -6,
            borderRadius: "50%",
            border: "1px solid var(--border-2)",
            animation: "pulse-ring-2 1.8s ease-in-out infinite",
            opacity: phase === "breathe" ? 1 : 0,
            transition: "opacity 0.6s ease",
          }} />
          <div style={{
            width: phase === "ready" ? 16 : 8,
            height: phase === "ready" ? 16 : 8,
            borderRadius: "50%",
            background: phase === "ready" ? "var(--accent)" : "var(--border-2)",
            transition: "all 0.8s cubic-bezier(0.22, 1, 0.36, 1)",
            boxShadow: phase === "ready" ? "0 0 12px var(--accent)" : "none",
          }} />
        </div>
      </div>

      <p style={{
        fontFamily: "Lora, serif",
        fontStyle: "italic",
        fontSize: "1.05rem",
        color: phase === "ready" ? "var(--text)" : "var(--text-2)",
        transition: "opacity 0.25s ease, color 0.8s ease",
        opacity: textVisible ? 1 : 0,
        marginBottom: "8px",
        lineHeight: 1.6,
      }}>
        {phase === "breathe" && "take a breath."}
        {phase === "hold"    && "you're still here."}
        {phase === "ready"   && "something's here."}
      </p>

      {skippable && (
        <button
          onClick={onDone}
          style={{
            marginTop: "20px",
            color: "var(--text-4)",
            fontSize: "0.62rem",
            letterSpacing: "0.08em",
            background: "none",
            border: "none",
            opacity: textVisible ? 1 : 0,
            transition: "opacity 0.25s ease",
          }}
        >
          skip
        </button>
      )}
    </div>
  );
}
