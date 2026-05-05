import { ImageResponse } from "next/og";

export const alt = "chrysalis loop";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ name?: string; rate?: string; freq?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const name = sp.name ?? "a loop";
  const rate = parseFloat(sp.rate ?? "0");
  const freq = parseInt(sp.freq ?? "0", 10);

  // Calculate filled dots (0-5 scale for interruption rate)
  const filledDots = Math.round(rate * 5);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#09090b",
          fontFamily:
            "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', sans-serif",
          padding: "40px",
        }}
      >
        {/* Header label */}
        <div
          style={{
            fontSize: "14px",
            color: "#52525b",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            marginBottom: "32px",
            fontWeight: 600,
          }}
        >
          chrysalis
        </div>

        {/* Loop name */}
        <div
          style={{
            fontSize: "88px",
            fontStyle: "italic",
            color: "#fafafa",
            marginBottom: "24px",
            textAlign: "center",
            lineHeight: 1.1,
            maxWidth: "900px",
            fontFamily: "Georgia, serif",
          }}
        >
          {name}
        </div>

        {/* Interruption rate dots */}
        <div
          style={{
            display: "flex",
            gap: "12px",
            marginBottom: "24px",
            justifyContent: "center",
          }}
        >
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              style={{
                width: "16px",
                height: "16px",
                borderRadius: "50%",
                background:
                  i < filledDots ? "#f5a623" : "#27272a",
                transition: "background 0.3s",
              }}
            />
          ))}
        </div>

        {/* Frequency text */}
        <div
          style={{
            fontSize: "18px",
            color: "#71717a",
            marginBottom: "48px",
            textAlign: "center",
          }}
        >
          {freq} {freq === 1 ? "time" : "times"} noticed
        </div>

        {/* Footer domain */}
        <div
          style={{
            fontSize: "12px",
            color: "#52525b",
            fontFamily: "monospace",
            letterSpacing: "0.02em",
          }}
        >
          chrysalis.app
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
