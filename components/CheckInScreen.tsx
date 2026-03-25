"use client";

import { useState, useEffect } from "react";
import { db, type Intervention } from "@/lib/db";

export default function CheckInScreen({ intervention, onDone }: { intervention: Intervention, onDone: () => void }) {
  const [text, setText] = useState("");
  const [loopName, setLoopName] = useState("");
  
  useEffect(() => {
    db.loops.get(intervention.loopId).then(l => {
      if (l) setLoopName(l.name.toLowerCase());
    });
  }, [intervention.loopId]);

  async function submit() {
    if (text.trim()) {
      await db.journalEntries.add({
        id: crypto.randomUUID(), userId: "local-user", createdAt: Date.now(),
        prompt: "yesterday, you tried something.\nwhat happened after?",
        response: text.trim(), entryType: "check_in", linkedInterventionId: intervention.id
      });
    }
    await db.interventions.update(intervention.id, { checkInShown: true });
    onDone();
  }

  async function skip() {
    await db.interventions.update(intervention.id, { checkInShown: true });
    onDone();
  }

  return (
    <div className="w-full max-w-xl animate-fade-up px-5 sm:px-6 flex flex-col items-center justify-center">
      <div className="mb-10 text-center">
        <p className="text-[var(--text-3)] mb-2 font-serif italic text-[1.1rem]">yesterday, you tried something.</p>
        <p className="text-[var(--text-4)] text-[0.8rem] mb-6">re: {loopName}</p>
        <h1 className="text-[var(--text-2)]" style={{ fontSize: "clamp(1.2rem, 4vw, 1.6rem)", fontFamily: "Lora, serif", fontStyle: "italic" }}>
          what happened after?
        </h1>
      </div>
      
      <div className="w-full glass-panel mb-8 p-5">
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="I noticed that..."
          rows={4}
          className="w-full bg-transparent border-none outline-none resize-none text-[var(--text)] text-[0.95rem] leading-[1.8]"
          style={{ fontFamily: "Lora, serif", fontStyle: text ? "normal" : "italic", caretColor: "var(--accent)" }}
        />
        <div className="flex items-center justify-end mt-4 pt-4 border-t border-[var(--border)] gap-4">
          <button onClick={skip} className="text-[var(--text-4)] text-[0.75rem] hover:text-[var(--text-3)] transition-colors">skip</button>
          <button onClick={submit} className="btn-primary py-2 px-5 text-[0.75rem]">save it</button>
        </div>
      </div>
    </div>
  );
}
