import { ImageResponse } from "next/og";
import { content } from "@/data/content";
import { MARK_RECTS } from "@/lib/brand-mark";
import { SITE } from "@/lib/site";

export const alt = `${SITE.fullName}: ${content.hero.titleStart} ${content.hero.titleEnd}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** A shop awning over the promise. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#0E1C57", color: "#FFFFFF" }}>
        <div style={{ display: "flex", height: 130 }}>
          {Array.from({ length: 12 }, (_, index) => (
            <div key={index} style={{ width: 100, height: 130, borderRadius: "0 0 50px 50px", background: index % 2 ? "#FBF7F0" : "#1F3FBF" }} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "64px 72px 60px" }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 100, lineHeight: 1.08, letterSpacing: -3 }}>
            <div style={{ display: "flex" }}>{content.hero.titleStart}</div>
            <div style={{ display: "flex", color: "#E0C7A0" }}>{content.hero.titleEnd}</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 36 }}>
            <svg width={56} height={56} viewBox="0 0 100 100" fill="#FFFFFF">
              {MARK_RECTS.map(([x, y, width, height], index) => (
                <rect key={index} x={x} y={y} width={width} height={height} />
              ))}
            </svg>
            {SITE.fullName}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
