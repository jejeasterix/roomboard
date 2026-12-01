import { describe, expect, it } from "vitest";
import { EMBEDDABLE_HOSTS, REFUSING_HOSTS, REWRITE_HOSTS, rewriteUrl, siteVerdict } from "./web-sites";

describe("web-sites", () => {
  it("watch?v=ID&t=1m30s → embed avec start=90", () => {
    expect(rewriteUrl("https://www.youtube.com/watch?v=abc123XYZ&t=1m30s")).toBe("https://www.youtube-nocookie.com/embed/abc123XYZ?start=90");
  });
  it("t en secondes, m.youtube.com", () => {
    expect(rewriteUrl("https://m.youtube.com/watch?v=abc123XYZ&t=90")).toBe("https://www.youtube-nocookie.com/embed/abc123XYZ?start=90");
  });
  it("youtu.be, shorts, embed", () => {
    expect(rewriteUrl("https://youtu.be/abc123XYZ")).toBe("https://www.youtube-nocookie.com/embed/abc123XYZ");
    expect(rewriteUrl("https://youtu.be/abc123XYZ?t=5")).toBe("https://www.youtube-nocookie.com/embed/abc123XYZ?start=5");
    expect(rewriteUrl("https://www.youtube.com/shorts/abc123XYZ")).toBe("https://www.youtube-nocookie.com/embed/abc123XYZ");
    expect(rewriteUrl("https://www.youtube.com/embed/abc123?start=5")).toBe("https://www.youtube-nocookie.com/embed/abc123?start=5");
  });
  it("vimeo", () => {
    expect(rewriteUrl("https://vimeo.com/123456")).toBe("https://player.vimeo.com/video/123456");
  });
  it("adresse inconnue ou identifiant invalide inchangés", () => {
    expect(rewriteUrl("https://exemple.test/x")).toBe("https://exemple.test/x");
    expect(rewriteUrl("https://www.youtube.com/watch?v=a")).toBe("https://www.youtube.com/watch?v=a");
    expect(rewriteUrl("https://www.youtube.com/watch")).toBe("https://www.youtube.com/watch");
  });
  it("siteVerdict", () => {
    expect(siteVerdict("https://docs.google.com/document/d/x/edit")).toBe("refuse");
    expect(siteVerdict("https://docs.google.com/document/d/x/preview")).toBe("integrable");
    expect(siteVerdict("https://www.youtube.com/watch?v=abc123XYZ")).toBe("refuse");
    expect(siteVerdict("https://www.youtube.com/embed/abc123XYZ")).toBe("integrable");
    expect(siteVerdict("https://github.com/x")).toBe("refuse");
    expect(siteVerdict("https://wordwall.net/x")).toBe("integrable");
    expect(siteVerdict("https://exemple.test/")).toBe("inconnu");
    expect(siteVerdict("pas une adresse")).toBe("inconnu");
  });
  it("listes de données", () => {
    expect(EMBEDDABLE_HOSTS).toContain("www.youtube-nocookie.com");
    expect(REFUSING_HOSTS).toContain("x.com");
    expect(REWRITE_HOSTS).toEqual(expect.arrayContaining(["youtu.be", "vimeo.com", "www.youtube.com"]));
  });
});
