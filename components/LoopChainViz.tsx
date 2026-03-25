"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  trigger?: string | null;
  emotion?: string | null;
  behavior?: string | null;
  reward?: string | null;
}

export default function LoopChainViz({ trigger, emotion, behavior, reward }: Props) {
  if (!trigger && !emotion && !behavior) return null;

  const containerRef = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);

  useEffect(() => {
    function draw() {
      if (!containerRef.current) return;
      const nodes = Array.from(containerRef.current.querySelectorAll("[data-node]")) as HTMLElement[];
      const newPaths: string[] = [];
      const contRect = containerRef.current.getBoundingClientRect();
      
      for (let i = 0; i < nodes.length - 1; i++) {
        const n1 = nodes[i].getBoundingClientRect();
        const n2 = nodes[i + 1].getBoundingClientRect();
        
        const x1 = n1.right - contRect.left;
        const y1 = n1.top + n1.height / 2 - contRect.top;
        const x2 = n2.left - contRect.left;
        const y2 = n2.top + n2.height / 2 - contRect.top;
        
        const dx = x2 - x1;
        const drop = 8;
        newPaths.push(`M ${x1} ${y1} C ${x1 + dx/2} ${y1 + drop}, ${x2 - dx/2} ${y2 + drop}, ${x2} ${y2}`);
      }
      
      if (nodes.length > 1) {
        const first = nodes[0].getBoundingClientRect();
        const last = nodes[nodes.length - 1].getBoundingClientRect();
        
        const startX = last.left + last.width / 2 - contRect.left;
        const startY = last.bottom - contRect.top;
        const endX = first.left + first.width / 2 - contRect.left;
        const endY = first.bottom - contRect.top;
        
        const dy = 28;
        newPaths.push(`M ${startX} ${startY} C ${startX} ${startY + dy}, ${endX} ${endY + dy}, ${endX} ${endY}`);
      }
      
      setPaths(newPaths);
    }
    
    // Slight delay to ensure DOM is ready and webfonts have loaded
    setTimeout(draw, 50);
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, [trigger, emotion, behavior, reward]);

  const nodes = [
    { key: "trigger", val: trigger, color: "var(--blue)", bg: "var(--blue-muted)" },
    { key: "emotion", val: emotion, color: "var(--accent-2)", bg: "var(--accent-muted)" },
    { key: "behavior", val: behavior, color: "var(--violet)", bg: "var(--violet-muted)" },
    { key: "reward", val: reward, color: "var(--green)", bg: "var(--green-muted)" },
  ].filter(n => !!n.val);

  return (
    <div className="relative mb-8 pb-8 pt-2" ref={containerRef}>
      <svg className="absolute inset-0 pointer-events-none w-full h-full" style={{ overflow: "visible" }}>
        {paths.map((d, i) => {
          const isLoopback = i === paths.length - 1 && nodes.length > 1;
          const strokeColor = isLoopback ? "var(--accent)" : "var(--text-3)";
          const strokeOpacity = isLoopback ? 0.4 : 0.3;
          return (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeOpacity={strokeOpacity}
              strokeDasharray={isLoopback ? "4 4" : "none"}
            />
          );
        })}
      </svg>
      
      <div className="relative z-10 flex flex-wrap gap-x-8 gap-y-6 items-center">
        {nodes.map((n) => (
          <div key={n.key} data-node className="flex flex-col items-center">
            <span className="text-[0.55rem] uppercase tracking-wider text-[var(--text-3)] mb-1.5">{n.key}</span>
            <div 
              className="px-4 py-1.5 rounded-full border border-[var(--border)]"
              style={{ background: n.bg, borderColor: `color-mix(in srgb, ${n.color} 40%, transparent)` }}
            >
              <span className="font-serif italic text-[0.85rem] text-[var(--text)] text-opacity-90">{n.val}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
