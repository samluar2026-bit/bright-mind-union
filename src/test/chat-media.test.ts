import { describe, expect, it } from "vitest";
import { commonsImages } from "@/lib/server/chat-media.server";
import { limitMarkdownImages, safeIllustration } from "@/lib/chat-media";

const fixture = (count: number) => ({ query: { pages: Object.fromEntries(Array.from({ length: count }, (_, i) => [String(i), { title: `File:Dog ${i}.jpg`, index: i, imageinfo: [{ url: `https://upload.wikimedia.org/dog-${i}.jpg`, thumburl: `https://upload.wikimedia.org/thumb/dog-${i}.jpg`, descriptionurl: `https://commons.wikimedia.org/wiki/File:Dog_${i}.jpg`, extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" } } }] }])) } });

describe("web image rules", () => {
  it("never returns more than the user's maximum of 80 web images", () => {
    const images = commonsImages(fixture(100), 100);
    expect(images).toHaveLength(80);
    expect(images[79]?.title).toBe("Dog 79.jpg");
  });
  it("caps displayed Markdown images at 80 too", () => {
    const text = Array.from({ length: 90 }, (_, i) => `![dog](https://bright.image/web-${i})`).join("\n");
    expect(limitMarkdownImages(text).match(/!\[/g)).toHaveLength(80);
  });
  it("preserves real sources and licensing, and returns no fabricated results", () => {
    expect(commonsImages({}, 80)).toEqual([]);
    expect(commonsImages(fixture(1), 1)[0]).toEqual({ id: "web-1", title: "Dog 0.jpg", url: "https://commons.wikimedia.org/wiki/File:Dog_0.jpg", imageUrl: "https://upload.wikimedia.org/thumb/dog-0.jpg", originalImageUrl: "https://upload.wikimedia.org/dog-0.jpg", license: "CC BY-SA 4.0" });
  });
  it("accepts numeric Wikimedia metadata without losing real photographs", () => {
    const data = fixture(1);
    const page = data.query.pages["0"];
    if (!page) throw new Error("Missing fixture");
    const info = page.imageinfo[0];
    if (!info) throw new Error("Missing image");
    const mixed = { query: { pages: { "0": { ...page, imageinfo: [{ ...info, extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, LicenseVersion: { value: 4 }, unrelated: null } }] } } } };
    expect(commonsImages(mixed, 1)[0]?.license).toBe("CC BY-SA 4.0");
    expect(commonsImages(mixed, 1)).toHaveLength(1);
  });
});

describe("free illustrations", () => {
  it("removes executable code and external resources before browser drawing", () => {
    const safe = safeIllustration('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><foreignObject/><image href="https://example.com/a.png"/><rect width="20" fill="url(https://example.com/a)"/><circle cx="10" cy="10" r="5"/></svg>');
    expect(safe).not.toMatch(/script|onload|foreignObject|https:\/\/example/);
    expect(safe).toContain('<circle cx="10" cy="10" r="5"');
    expect(safe).toContain('width="1024"');
  });
  it("does not present incomplete or invalid generated drawings as completed images", () => {
    expect(() => safeIllustration('<svg><circle')).toThrow();
  });
});