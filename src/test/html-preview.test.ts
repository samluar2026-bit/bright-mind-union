import { describe, expect, it } from "vitest";
import { isPreviewableHtml } from "@/components/common/Markdown";

describe("HTML preview detection", () => {
  it("offers preview for html code blocks", () => {
    expect(isPreviewableHtml("html", "<h1>Hola</h1>")).toBe(true);
  });
  it("offers preview for unlabeled full pages", () => {
    expect(isPreviewableHtml("xml", "<!DOCTYPE html><html><body></body></html>")).toBe(true);
  });
  it("does not offer preview for other languages", () => {
    expect(isPreviewableHtml("javascript", "document.body.innerHTML = '<html>'")).toBe(false);
  });
});
