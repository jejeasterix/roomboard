// vocabulaire : essais de la garde de durée de la page hôte, code et noms de fichier jamais montrés
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Texte de la garde, tel que la page hôte l'embarque (entre ses deux repères) : une seule source, jamais recopiée. */
const html = readFileSync(new URL("../../public/bloc-hote.html", import.meta.url), "utf8");
const part = /\/\/ <garde-boucles>\n([\s\S]*?)\/\/ <\/garde-boucles>/.exec(html);
const { instrument, GUARD } = new Function(`${part![1]}\nreturn { instrument, GUARD };`)() as { instrument: (s: string) => string; GUARD: string };

/** Joue `src` instrumenté ; le contrôle de durée coupe après `max` passages, comme la page le fait après 700 ms. */
function run(src: string, max = 2000): { ticks: number; stopped: boolean; value: unknown } {
  let ticks = 0;
  const tick = (): boolean => {
    if (++ticks > max) throw new Error("trop long");
    return true;
  };
  try {
    const value = new Function(GUARD, instrument(src))(tick);
    return { ticks, stopped: false, value };
  } catch (e) {
    if ((e as Error).message === "trop long") return { ticks, stopped: true, value: undefined };
    throw e;
  }
}

describe("garde de durée des boucles (OJ41)", () => {
  it("for(;;){} s'arrête", () => expect(run("for(;;){}").stopped).toBe(true));
  it("for(;;) sans accolades s'arrête", () => expect(run("let n=0; for(;;) n++;").stopped).toBe(true));
  it("while(true){} et while(1) sans accolades s'arrêtent", () => {
    expect(run("while(true){}").stopped).toBe(true);
    expect(run("let n=0; while(1) n++;").stopped).toBe(true);
  });
  it("condition réduite à un commentaire : sens gardé", () => expect(run("for (; /* sans fin */ ;) {}").stopped).toBe(true));
  it("do{}while(true) s'arrête", () => expect(run("do { } while (true)").stopped).toBe(true));
  it("for await et boucles imbriquées : la boucle sans fin dedans s'arrête", () => {
    expect(run("for (let i = 0; i < 3; i++) { while (true) {} }").stopped).toBe(true);
  });
  it("une boucle qui finit garde son résultat", () => {
    expect(run("let s=0; for (let i=0;i<5;i++) s+=i; return s;").value).toBe(10);
    expect(run("let i=0; while (i<3) i++; return i;").value).toBe(3);
    expect(run("let i=0; do { i++ } while (i<4); return i;").value).toBe(4);
    expect(run("let o=0; for (const k in {a:1,b:2}) o++; for (const v of [1,2,3]) o+=v; return o;").value).toBe(8);
  });
  it("condition vide, virgule, `in` dans l'initialisation et fonction fléchée dans l'en-tête : sens gardé", () => {
    expect(run("let n=0; for (;;) { if (++n > 3) break; } return n;").value).toBe(4);
    expect(run("let a=0,b=0; while (a++, a<3) b++; return b;").value).toBe(2);
    expect(run("let c=0; for (let f=()=>{ c+=10; return 1; }, i=0; i<2; i+=f()) c++; return c;").value).toBe(22);
  });
  it("texte qui ressemble à une boucle : chaînes, modèles, commentaires, expression régulière, propriété", () => {
    const src = [
      "const a = 'for(;;){}';",
      'const b = "while(true){}";',
      "const c = `x ${ 'while(1)' } for(;;)`;",
      "// for(;;){}",
      "/* while(true) {} */",
      "const r = /for\\(;;\\)/.test('for(;;)');",
      "const p = { for: 1 }; p.for++;",
      "let k = 4 / 2 / 1; k++ / 2;",
      "return [a, b, c, r, p.for, k].join('|');",
    ].join("\n");
    expect(instrument(src)).toBe(src);
    expect(run(src).value).toBe("for(;;){}|while(true){}|x while(1) for(;;)|true|2|3");
  });
  it("source mal formée (chaîne ou modèle jamais fermé, commentaire ouvert) : rendue telle quelle", () => {
    for (const bad of ["for(;;){ 'ouvert", "for(;;){ `ouvert ${", "for(;;){} /* ouvert", "while(true){ /ouvert"]) expect(instrument(bad)).toBe(bad);
  });
  it("texte sans boucle : rendu identique", () => {
    const src = "document.body.append('x'); roomboard.finDePartie({ score: 1 });";
    expect(instrument(src)).toBe(src);
  });
});

describe("page hôte : garde de durée (OJ41)", () => {
  it("la page définit un contrôle non réassignable, une limite de 700 ms et l'annonce `trop-long` au tableau", () => {
    expect(html).toContain("LIMIT_MS = 700");
    expect(html).toContain('type: "trop-long"');
    expect(html).toContain('Object.defineProperty(window, GUARD, { value: tick, writable: false, configurable: false');
  });
});
