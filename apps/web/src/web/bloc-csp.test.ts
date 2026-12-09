// vocabulaire : règle de sécurité, nom de fichier et balises, jamais montrés
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOC_CSP, BLOC_HOST_PATH, blocHeaderCsp } from "./bloc-csp";

describe("bloc-csp (OI69, DA-3)", () => {
  it("en-tête : sandbox allow-scripts seul, frame-ancestors, puis la règle du bloc", () => {
    const h = blocHeaderCsp("'self'");
    expect(h.startsWith("sandbox allow-scripts; frame-ancestors 'self'; ")).toBe(true);
    expect(h).toBe(`sandbox allow-scripts; frame-ancestors 'self'; ${BLOC_CSP}`);
    expect(h.match(/allow-[a-z-]+/g)).toEqual(["allow-scripts"]);
  });

  it("règle du bloc : ni eval, ni réseau, ni joker, ni allow-same-origin", () => {
    for (const bad of ["'unsafe-eval'", "https:", "http:", "*", "allow-same-origin", "sandbox", "frame-ancestors"]) {
      expect(BLOC_CSP).not.toContain(bad);
    }
    for (const d of ["default-src 'none'", "connect-src 'none'", "frame-src 'none'", "base-uri 'none'", "form-action 'none'"]) {
      expect(BLOC_CSP).toContain(d);
    }
  });

  it("la <meta> CSP de la page hôte vaut BLOC_CSP et la page porte sa marque", () => {
    expect(BLOC_HOST_PATH).toBe("bloc-hote.html");
    const html = readFileSync(new URL(`../../public/${BLOC_HOST_PATH}`, import.meta.url), "utf8");
    const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
    expect(meta?.[1]).toBe(BLOC_CSP);
    expect(html).toContain('<meta name="roomboard-page" content="bloc-hote-v1">');
    expect(html).not.toContain("srcdoc");
  });
});
