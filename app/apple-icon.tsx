import { ImageResponse } from "next/og";
import { MARK_RECTS } from "@/lib/brand-mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1F3FBF", borderRadius: 40 }}>
        <svg width={128} height={128} viewBox="0 0 100 100" fill="#FFFFFF">
          {MARK_RECTS.map(([x, y, width, height], index) => (
            <rect key={index} x={x} y={y} width={width} height={height} />
          ))}
        </svg>
      </div>
    ),
    { ...size },
  );
}
