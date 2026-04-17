"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export default function WelcomePage() {
  const router = useRouter();
  const [slide, setSlide] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onboarded = typeof window !== "undefined"
      ? localStorage.getItem("chrysalis.onboarded") === "true"
      : false;
    if (onboarded) {
      router.replace("/");
    }
  }, [router]);

  const handleNext = () => {
    if (slide < 2) setSlide(slide + 1);
  };

  const handleStart = () => {
    localStorage.setItem("chrysalis.onboarded", "true");
    router.push("/");
  };

  const handleSkip = () => {
    localStorage.setItem("chrysalis.onboarded", "true");
    router.push("/");
  };

  if (!mounted) return null;

  const slides = [
    {
      header: "chrysalis",
      text: "this is a place to notice\nthe patterns that keep showing up.",
      subtext: "not a journal. not a habit tracker.\na tool for interrupting loops.",
      showButton: true,
      buttonLabel: "next →",
    },
    {
      header: "three times",
      text: "log a moment. the system listens.\nwhen the same shape shows up\nthree times, it becomes a loop —\na thing you can now choose against.",
      showButton: true,
      buttonLabel: "next →",
    },
    {
      header: "your data",
      text: "your thoughts never leave this device.\nno account. no cloud. no tracking.\nyou own the JSON. we never see it.",
      showButton: false,
      buttonLabel: "start noticing",
    },
  ];

  const current = slides[slide];
  const isReducedMotion =
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  return (
    <div
      className="flex flex-col min-h-dvh items-center justify-center px-6 transition-all"
      style={{
        background: "var(--bg)",
        opacity: mounted ? 1 : 0,
        transitionDuration: isReducedMotion ? "0ms" : "250ms",
      }}
    >
      {/* Slide container */}
      <div
        className="w-full max-w-md text-center"
        style={{
          animation: isReducedMotion ? "none" : `fade-in 250ms ease forwards`,
        }}
      >
        {/* Header */}
        <p
          className="text-subtle-label mb-16"
          style={{
            color: "var(--text-3)",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
          }}
        >
          {current.header}
        </p>

        {/* Main text */}
        <p
          className="mb-8"
          style={{
            fontFamily: "Lora, serif",
            fontStyle: "italic",
            fontSize: "1.3rem",
            color: "var(--text-1)",
            lineHeight: 1.6,
            whiteSpace: "pre-wrap",
          }}
        >
          {current.text}
        </p>

        {/* Subtext (only slide 1) */}
        {current.subtext && (
          <p
            className="mb-16"
            style={{
              fontFamily: "IBM Plex Mono, monospace",
              fontSize: "0.85rem",
              color: "var(--text-3)",
              lineHeight: 1.5,
              whiteSpace: "pre-wrap",
            }}
          >
            {current.subtext}
          </p>
        )}

        {/* Buttons */}
        <div className="flex items-center justify-center gap-6 mb-12">
          {slide < 2 ? (
            <>
              <button
                onClick={handleNext}
                className="btn-primary py-2.5 px-8"
                aria-label="go to next slide"
              >
                {current.buttonLabel}
              </button>
              <button
                onClick={handleSkip}
                className="text-[var(--text-4)] text-[0.8rem] hover:underline bg-transparent border-none"
                aria-label="skip onboarding"
              >
                skip
              </button>
            </>
          ) : (
            <button
              onClick={handleStart}
              className="btn-primary py-2.5 px-8"
              aria-label="begin noticing patterns"
            >
              {current.buttonLabel}
            </button>
          )}
        </div>

        {/* Slide indicators */}
        <div className="flex justify-center gap-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                background: i === slide ? "var(--accent)" : "var(--border-2)",
                transition: isReducedMotion ? "none" : "background 250ms ease",
              }}
              aria-label={`slide ${i + 1} indicator`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
