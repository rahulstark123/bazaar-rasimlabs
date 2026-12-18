import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { compress } from "./photos";

vi.mock("server-only", () => ({}));

describe("photos", () => {
  it("makes a large photo a small WebP without hidden details", async () => {
    const noise = { create: { width: 3000, height: 2000, channels: 3 as const, background: "#888", noise: { type: "gaussian" as const, mean: 128, sigma: 12 } } };
    const large = await sharp(noise).withExif({ IFD0: { Artist: "Asha" } }).jpeg({ quality: 95 }).toBuffer();
    const small = (await compress(large, "product"))!;
    const { format, width, height, exif } = await sharp(small).metadata();
    expect([format, width, height, exif]).toEqual(["webp", 1000, 667, undefined]);
    expect(small.length).toBeLessThan(large.length / 5);
  });
  it("refuses what is not a photo", async () => {
    expect(await compress(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>"), "logo")).toBeNull();
    expect(await compress(Buffer.from("hello"), "logo")).toBeNull();
  });
});
