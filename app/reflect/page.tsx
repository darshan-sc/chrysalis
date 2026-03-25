"use client";

import { useState, useEffect } from "react";
import Nav from "@/components/Nav";
import { db, type RawEvent } from "@/lib/db";
import Link from "next/link";

const PROMPTS = [
  "looking at today — what do you notice?",
  "what was hardest today, and what does that say?",
  "what did you try to protect yourself from today?",
  "if tomorrow looked slightly different, what would that feel like?",
];

export default function ReflectPage() {
  const [events, setEvents] = useState<RawEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
  const prompt = PROMPTS[dayOfYear % PROMPTS.length];

  useEffect(() => {
    async function load() {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      
      const allEvents = await db.rawEvents
        .where("userId").equals("local-user")
        .and(e => e.timestamp >= startOfDay.getTime())
        .toArray();
      
      const recent = allEvents.sort((a,b) => b.timestamp - a.timestamp).slice(0, 3);
      setEvents(recent);
      setLoading(false);
    }
    load();
  }, []);

  async function save() {
    if (!text.trim()) return;
    await db.journalEntries.add({
      id: crypto.randomUUID(), userId: "local-user", createdAt: Date.now(),
      prompt, response: text.trim(), entryType: "end_of_day"
    });
    setSaved(true);
  }

  return (
    <div className="flex flex-col min-h-dvh" style={{ background: "var(--bg)" }}>
      <Nav />
      <main className="flex-1 max-w-2xl w-full mx-auto px-5 py-12 flex flex-col">
        {!loading && (
          <div className="w-full flex justify-end mb-6 animate-fade-in z-10">
             <Link href="/reflect/history" className="text-[var(--text-4)] hover:text-[var(--text-3)] text-[0.7rem] uppercase tracking-wider transition-colors bg-[var(--bg-2)] hover:bg-[var(--bg-3)] px-4 py-2 rounded-full border border-[var(--border)] hover:border-[var(--border-2)] font-medium">
               past entries →
             </Link>
          </div>
        )}
        {loading ? (
          <div className="flex-1 flex justify-center items-center">
            <p className="text-[var(--text-4)] text-[0.8rem]" style={{ animation: "breathe 1.5s ease-in-out infinite" }}>loading...</p>
          </div>
        ) : (
          <div className="animate-fade-up flex-1 flex flex-col">
            {events.length > 0 && (
              <div className="mb-12">
                <p className="text-[var(--text-3)] text-[0.85rem] mb-4 font-serif italic text-center">today you logged:</p>
                <div className="flex flex-col gap-3 max-w-lg mx-auto w-full">
                  {events.map((e, i) => (
                    <div key={e.id} className={`glass-panel p-4 animate-fade-up delay-${Math.min((i+1)*100, 500)}`}>
                      <p className="font-serif italic text-[0.95rem] text-[var(--text-2)]">&ldquo;{e.rawText}&rdquo;</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="flex-1 flex flex-col items-center justify-center text-center mt-6 mb-12">
              <h2 className="text-[var(--text-1)] text-[1.2rem] leading-[1.6] font-serif mb-10">{prompt}</h2>
              {saved ? (
                <p className="text-[var(--text-3)] font-serif italic text-[1.05rem] animate-fade-in">saved.</p>
              ) : (
                <div className="w-full relative max-w-xl mx-auto">
                  <textarea
                    value={text} onChange={e => setText(e.target.value)}
                    placeholder="reflect..."
                    className="w-full bg-transparent border-none outline-none resize-none text-[var(--text)] text-[1.05rem] leading-[1.8] min-h-[120px]"
                    style={{ fontFamily: "Lora, serif", fontStyle: text ? "normal" : "italic", caretColor: "var(--accent)" }}
                  />
                  {text.trim() && (
                    <div className="flex justify-end mt-4 animate-fade-in">
                      <button onClick={save} className="btn-primary py-2.5 px-6">save</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
