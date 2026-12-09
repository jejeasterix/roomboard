// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { MSG_CODE, MSG_HTTP, httpsUrl, readWebInput } from "./web-address";

// happy-dom charge le cadre d'un document analysé (bruit sur stderr) ; un <template> reste inerte. Le vrai navigateur
// passe par DOMParser, qui n'exécute ni ne charge rien.
const parse = (h: string): Document => {
  const t = document.createElement("template");
  t.innerHTML = h;
  return { querySelector: (q: string) => t.content.querySelector(q) } as unknown as Document;
};

describe("web-address", () => {
  it("S2 : code d'intégration nettoyé, réécrit, dimensions gardées", () => {
    const t = '<iframe width="640" height="360" src="https://www.youtube.com/embed/abc123?start=5" onload="alert(1)"></iframe><script>alert(2)</script>';
    expect(readWebInput(t, parse)).toEqual({ kind: "page", url: "https://www.youtube-nocookie.com/embed/abc123?start=5", title: "", w: 640, h: 360 });
  });
  it("texte ordinaire → null", () => {
    expect(readWebInput("<div>bonjour</div>", parse)).toBeNull();
    expect(readWebInput("bonjour", parse)).toBeNull();
  });
  it("cadre sans src https → MSG_CODE", () => {
    expect(readWebInput("<iframe></iframe>", parse)).toEqual({ kind: "refus", message: MSG_CODE });
    expect(readWebInput('<iframe src="http://x.test/"></iframe>', parse)).toEqual({ kind: "refus", message: MSG_CODE });
  });
  it("src javascript: → MSG_CODE", () => {
    expect(readWebInput('<iframe src="javascript:alert(1)"></iframe>', parse)).toEqual({ kind: "refus", message: MSG_CODE });
  });
  it("http:// → MSG_HTTP", () => {
    expect(readWebInput("http://exemple.test", parse)).toEqual({ kind: "refus", message: MSG_HTTP });
  });
  it("adresse seule", () => {
    expect(readWebInput("  https://exemple.test/a  ", parse)).toEqual({ kind: "page", url: "https://exemple.test/a", title: "" });
  });
  it("identifiants dans l'adresse → null", () => {
    expect(readWebInput("https://user:pw@x.test", parse)).toBeNull();
    expect(httpsUrl("https://user:pw@x.test")).toBeNull();
  });
  it("largeur 100% → pas de w ; 99999 → 3840", () => {
    const a = readWebInput('<iframe width="100%" src="https://x.test/"></iframe>', parse);
    expect(a).toEqual({ kind: "page", url: "https://x.test/", title: "" });
    const b = readWebInput('<iframe width="99999" height="5" src="https://x.test/"></iframe>', parse);
    expect(b).toMatchObject({ w: 3840, h: 90 });
  });
  it("deux adresses séparées par un blanc → null", () => {
    expect(readWebInput("https://a.test/ https://b.test/", parse)).toBeNull();
  });
  it("titre rogné à 200", () => {
    const r = readWebInput(`<iframe title="${"é".repeat(300)}" src="https://x.test/"></iframe>`, parse);
    expect(r).toMatchObject({ kind: "page" });
    expect([...(r as { title: string }).title]).toHaveLength(200);
  });
  it("seul le premier cadre compte", () => {
    const r = readWebInput('<iframe src="https://a.test/"></iframe><iframe src="https://b.test/"></iframe>', parse);
    expect(r).toMatchObject({ url: "https://a.test/" });
  });
});
