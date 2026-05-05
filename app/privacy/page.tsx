"use client";

import Link from "next/link";

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh flex flex-col" style={{ background: "var(--bg)" }}>
      {/* Nav bar */}
      <nav className="glass-nav sticky top-0 z-40 px-6 py-4 border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-3xl mx-auto">
          <Link href="/" className="text-[0.75rem] uppercase tracking-widest" style={{ color: "var(--text-3)", opacity: 0.7 }}>
            chrysalis
          </Link>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 flex flex-col items-center px-6 py-16" style={{ background: "var(--bg)" }}>
        <div className="max-w-xl w-full">
          {/* Header */}
          <h1 className="font-serif italic text-[1.4rem] leading-tight mb-12" style={{ color: "var(--text)" }}>
            your thoughts never leave this device.
          </h1>

          <p className="text-[0.85rem] leading-relaxed mb-8" style={{ color: "var(--text-3)" }}>
            that's it. that's the whole policy.
          </p>

          {/* Section 1: What's stored here */}
          <section className="mb-10">
            <h2 className="font-serif italic text-[0.95rem] mb-4" style={{ color: "var(--text-2)" }}>
              what's stored here
            </h2>
            <p className="text-[0.85rem] leading-relaxed" style={{ color: "var(--text-3)" }}>
              every log, every extracted pattern, every intervention, every reflection — all in your browser's local database (IndexedDB), in a single JSON structure you own. we have no server-side database, no account, no login, no tracking pixel.
            </p>
          </section>

          {/* Section 2: When the app talks to AI */}
          <section className="mb-10">
            <h2 className="font-serif italic text-[0.95rem] mb-4" style={{ color: "var(--text-2)" }}>
              when the app talks to ai
            </h2>
            <p className="text-[0.85rem] leading-relaxed" style={{ color: "var(--text-3)" }}>
              we call Google Gemini's API to extract patterns from what you write. the request contains only your text — no identifier, no session token, no cookies. Gemini's paid tier does not use API content to train models. you can self-host your own inference endpoint if you don't trust us (see README).
            </p>
          </section>

          {/* Section 3: What you can do anytime */}
          <section className="mb-10">
            <h2 className="font-serif italic text-[0.95rem] mb-4" style={{ color: "var(--text-2)" }}>
              what you can do anytime
            </h2>
            <p className="text-[0.85rem] leading-relaxed" style={{ color: "var(--text-3)" }}>
              export all your data to a JSON file from /settings. import a backup from /settings. delete everything from /settings.
            </p>
          </section>

          {/* Section 4: What we cannot do */}
          <section className="mb-12">
            <h2 className="font-serif italic text-[0.95rem] mb-4" style={{ color: "var(--text-2)" }}>
              what we cannot do even if we wanted to
            </h2>
            <ul className="text-[0.85rem] leading-relaxed space-y-3" style={{ color: "var(--text-3)" }}>
              <li>• we cannot read your data (we don't have it)</li>
              <li>• we cannot recover your data if you clear your browser (back it up)</li>
              <li>• we cannot sell your data (we don't have it)</li>
              <li>• we cannot comply with a government subpoena for your data (we don't have it)</li>
            </ul>
          </section>

          {/* Footer */}
          <div className="pt-8 border-t" style={{ borderColor: "var(--border)" }}>
            <p className="text-[0.75rem] leading-relaxed" style={{ color: "var(--text-4)" }}>
              this page is ~200 lines of React. no tracking. you can read the source on <a href="https://github.com/darshan-sc/chrysalis" className="hover:underline">github</a>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
