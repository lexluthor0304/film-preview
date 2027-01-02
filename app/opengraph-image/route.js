import { ImageResponse } from "next/og";

const size = { width: 1200, height: 630 };

export const dynamic = "force-static";

function SprocketHoles() {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "0 21px" }}>
      {Array.from({ length: 19 }, (_, index) => (
        <div key={index} style={{ width: 36, height: 26, borderRadius: 7, background: "#f1f2ee" }} />
      ))}
    </div>
  );
}

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "26px 0",
          background: "#0c0d0c",
          color: "#f1f2ee",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <SprocketHoles />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 28,
            padding: "0 72px",
          }}
        >
          <div style={{ display: "flex", fontSize: 30, color: "#f5b335" }}>
            Free · Browser-based · No upload
          </div>
          <div style={{ fontSize: 76, lineHeight: 1.12, letterSpacing: "-0.015em", maxWidth: 1000 }}>
            Online film negative viewer that turns negatives into positives in real time
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#b9bcb6" }}>
            35mm · 120 · 4×5 — straight from your camera
          </div>
        </div>
        <SprocketHoles />
      </div>
    ),
    size
  );
}
