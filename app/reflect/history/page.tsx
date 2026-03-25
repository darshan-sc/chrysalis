"use client";

import { useState, useEffect } from "react";
import Nav from "@/components/Nav";
import { db, type JournalEntry } from "@/lib/db";
import Link from "next/link";

interface GroupedEntries {
  dateStr: string;
  timestamp: number;
  entries: JournalEntry[];
}

export default function HistoryPage() {
  const [groups, setGroups] = useState<GroupedEntries[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const allEntries = await db.journalEntries.where("userId").equals("local-user").toArray();
      allEntries.sort((a, b) => b.createdAt - a.createdAt);

      const grouped = allEntries.reduce((acc, entry) => {
        const d = new Date(entry.createdAt);
        const dateStr = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        
        if (!acc[dateStr]) acc[dateStr] = { dateStr, timestamp: d.setHours(0,0,0,0), entries: [] };
        acc[dateStr].entries.push(entry);
        return acc;
      }, {} as Record<string, GroupedEntries>);

      setGroups(Object.values(grouped).sort((a,b) => b.timestamp - a.timestamp));
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div className="flex flex-col min-h-dvh" style={{ background: "var(--bg)" }}>
      <Nav />
      <main className="flex-1 max-w-2xl w-full mx-auto px-5 py-12 flex flex-col">
        <div className="animate-fade-up mb-10 flex items-baseline justify-between">
          <h2 className="text-serif-base text-[var(--text-1)] text-[1.4rem]">past entries</h2>
          <Link href="/reflect" className="text-[var(--text-4)] text-[0.75rem] hover:text-[var(--text-2)] transition-colors tracking-wide bg-[var(--bg-2)] hover:bg-[var(--bg-3)] px-3 py-1.5 rounded-full border border-[var(--border)] hover:border-[var(--border-2)]">
            ← today
          </Link>
        </div>

        {loading ? (
          <div className="flex-1 flex justify-center items-center">
            <p className="text-[var(--text-4)] text-[0.8rem]" style={{ animation: "breathe 1.5s ease-in-out infinite" }}>loading...</p>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex-1 flex justify-center mt-20 animate-fade-in">
            <p className="text-[var(--text-3)] text-[0.9rem] font-serif italic">no entries yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-12 pb-20">
            {groups.map((group, i) => (
              <div key={group.dateStr} className={`animate-fade-up delay-${Math.min((i+1)*100, 300)}`}>
                <h3 className="text-[var(--text-3)] text-[0.7rem] uppercase tracking-[0.08em] mb-5 pb-2 border-b border-[var(--border)] font-medium">{group.dateStr}</h3>
                <div className="flex flex-col gap-5">
                  {group.entries.map(entry => (
                    <div key={entry.id} className="glass-panel p-5 sm:p-6 transition-colors hover:border-[var(--border-2)]">
                      <div className="flex items-start justify-between gap-4 mb-4">
                        <p className="font-serif italic text-[1.05rem] text-[var(--text-2)] leading-snug">{entry.prompt}</p>
                        <span className="text-[var(--text-4)] text-[0.65rem] shrink-0 whitespace-nowrap pt-1">
                          {new Date(entry.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[var(--text)] text-[0.95rem] leading-[1.7] whitespace-pre-wrap bg-[var(--bg-2)]/30 p-4 rounded-[12px]">
                        {entry.response}
                      </p>
                      {entry.entryType !== "end_of_day" && (
                        <div className="mt-4 inline-flex items-center">
                          <span className="text-[var(--text-4)] text-[0.55rem] uppercase tracking-wider bg-[var(--bg-3)] px-2 py-1 rounded-md border border-[var(--border)]">
                            {entry.entryType.replace('_', ' ')}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
