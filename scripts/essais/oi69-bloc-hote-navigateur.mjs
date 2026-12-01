#!/usr/bin/env node
// Essai OI69 T3 (page hôte du bloc de code, DA-2, DA-3, DA-5) au navigateur. Application construite (apps/web/dist)
// servie par le banc avec la CSP de la coque sur toute réponse, sauf /bloc-hote.html qui reçoit l'en-tête du bloc
// (`headersFor`). Chromium headless de Playwright ; aucun réseau réel : toute requête hors de 127.0.0.1 est coupée et
// fait échouer l'essai. Les cadres d'essai sont posés dans la page de l'application, donc sous la CSP de la coque.
// 1. srcdoc (P1, patron écarté) : un cadre `srcdoc` hérite de la CSP de l'application ; son script est refusé.
// 2. Poignée de main : `pret` venu du seul cadre, code monté par le DOM, clic compté, second envoi ignoré, un seul `load`.
// 2b. WebRTC (revue de T3) : aucune directive CSP ne le couvre ; l'amorce rend ses constructeurs indisponibles et non
//     réassignables ; aucun paquet vers un faux STUN local.
// 3. Pause : ni script, ni attribut on…, ni javascript: (même masqué par tabulation, saut de ligne ou caractère de
//    contrôle), ni meta, link, base ; aucune requête espion ; un seul `load` ; le verrou <meta> refuse seul un on… ou un
//    javascript: posé après le montage.
// 3b. Liens en pause (T7) : href, action, formaction, target, formtarget retirés ; un lien touché ne navigue pas.
// 3c. Départ annoncé (T7) : un bloc actif qui change de page envoie `{rb:1,type:"depart"}` une fois.
// 4. Origine opaque même sans attribut `sandbox` (en-tête) : `self.origin` vaut "null", `localStorage` et
//    `parent.document` lèvent.
// 5. Cadrage hostile : une autre origine (second banc) ne peut pas cadrer la page hôte (`frame-ancestors`).
// 6. Page ouverte seule : l'amorce ne fait rien (aucun `pret`, pas de `window.roomboard`).
// Lancé par verifier.sh --e2e. Code de sortie : 0 réussi, 1 échec, 2 outil absent.
import { createSocket } from "node:dgram";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIST, Echec, blocCsp, coqueCsp, loadPlaywright, serve } from "./commun.mjs";

const LABEL = "OI69 bloc-hote";
const HOST = "/bloc-hote.html";
const MARKER = '<meta name="roomboard-page" content="bloc-hote-v1">';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Relit `fn` toutes les 50 ms jusqu'à vrai, `ms` au plus (pas de `waitForFunction` : page sous CSP sans eval). */
async function until(fn, ms) {
  const end = Date.now() + ms;
  for (;;) {
    if (await fn()) return true;
    if (Date.now() > end) return false;
    await wait(50);
  }
}

/** Écoute des messages dans la page de l'application, chacun noté avec le nom du cadre dont il vient (`event.source`). */
async function installParent(page) {
  await page.evaluate(() => {
    const st = { msgs: [] };
    window.__oi69 = st;
    window.addEventListener("message", (e) => {
      const f = [...document.querySelectorAll("iframe[data-oi69]")].find((x) => x.contentWindow === e.source);
      st.msgs.push({ from: f ? f.dataset.oi69 : null, data: e.data });
    });
  });
}

const msgs = (page) => page.evaluate(() => window.__oi69.msgs);
const loads = (page, name) => page.$eval(`iframe[data-oi69="${name}"]`, (f) => Number(f.dataset.loads));

/** Cadre posé dans la page, `load` compté dès avant sa première navigation. */
async function addFrame(page, name, attrs) {
  await page.evaluate(({ name, attrs }) => {
    for (const old of document.querySelectorAll("iframe[data-oi69]")) old.remove();
    const f = document.createElement("iframe");
    f.dataset.oi69 = name;
    f.dataset.loads = "0";
    f.addEventListener("load", () => {
      f.dataset.loads = String(Number(f.dataset.loads) + 1);
    });
    f.style.cssText = "position:fixed;left:0;top:0;width:360px;height:180px;z-index:2147483647;background:#fff;border:0";
    for (const [k, v] of Object.entries(attrs)) f.setAttribute(k, v);
    document.body.appendChild(f);
  }, { name, attrs });
  return (await page.$(`iframe[data-oi69="${name}"]`)).contentFrame();
}

const waitPret = (page, name) =>
  until(async () => (await msgs(page)).some((m) => m.from === name && m.data?.rb === 1 && m.data.type === "pret"), 5000);

const post = (page, name, data) =>
  page.evaluate(({ name, data }) => {
    document.querySelector(`iframe[data-oi69="${name}"]`).contentWindow.postMessage(data, "*");
  }, { name, data });

async function headersServed(base) {
  const r = await fetch(`${base}${HOST}`);
  const csp = r.headers.get("content-security-policy");
  if (r.status !== 200 || csp !== blocCsp()) throw new Echec(`en-tête de ${HOST} : ${r.status} ${csp}`);
  if (!csp.startsWith("sandbox allow-scripts; frame-ancestors 'self'; ")) throw new Echec(`en-tête du bloc : ${csp}`);
  if (!(await r.text()).includes(MARKER)) throw new Echec(`${HOST} sans sa marque`);
  for (const p of ["/", "/index.html"]) {
    const o = await fetch(`${base}${p}`);
    if (o.headers.get("content-security-policy") !== coqueCsp()) throw new Echec(`${p} : CSP de la coque attendue`);
  }
  console.log(`${LABEL} · en-têtes : ${HOST} sert la CSP du bloc, le reste garde celle de la coque`);
}

async function scenario(context, base, hostileBase) {
  const page = await context.newPage();
  const consoleText = [];
  const errors = [];
  const requests = [];
  page.on("console", (m) => consoleText.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("request", (r) => requests.push(r.url()));
  await page.goto(`${base}/?fichiers=repli`, { waitUntil: "load" });
  await installParent(page);

  // 1. srcdoc : hérite de la CSP de l'application, le script n'est pas exécuté (P1).
  await addFrame(page, "srcdoc", { sandbox: "allow-scripts", srcdoc: '<script>parent.postMessage("vu", "*")</script>' });
  await wait(2000);
  const vu = (await msgs(page)).filter((m) => m.from === "srcdoc");
  const refus = consoleText.filter((t) => /Content Security Policy/i.test(t) && /script/i.test(t));
  console.log(`${LABEL} · 1 srcdoc : ${vu.length} message(s) en 2 s ; refus CSP à la console : ${refus.length}`);
  if (vu.length !== 0) throw new Echec("srcdoc : le script a tourné sous la CSP de l'application (P1 démenti)");
  if (refus.length === 0) throw new Echec("srcdoc : aucun refus CSP relevé à la console");

  // 2. Poignée de main, montage par le DOM, un seul `load`.
  let fr = await addFrame(page, "hote", { sandbox: "allow-scripts", src: HOST });
  if (!(await waitPret(page, "hote"))) throw new Echec("poignée de main : aucun pret venu du cadre de la page hôte");
  await post(page, "hote", {
    rb: 1,
    type: "code",
    html: "<button id=b>0</button><script>document.title='h'</script>",
    css: "button{color:red}",
    js: "b.onclick=()=>b.textContent=+b.textContent+1",
    settings: {},
    actif: true,
  });
  await fr.waitForSelector("#b", { timeout: 5000 });
  await fr.click("#b");
  await until(async () => (await fr.textContent("#b")) === "1", 2000);
  await post(page, "hote", { rb: 1, type: "code", html: "<p id=z>2</p>", css: "", js: "", settings: {}, actif: true });
  await wait(500);
  const vu2 = await fr.evaluate(() => ({
    text: document.querySelector("#b")?.textContent,
    title: document.title,
    color: getComputedStyle(document.querySelector("#b")).color,
    second: document.querySelector("#z") !== null,
    origin: self.origin,
    api: typeof window.roomboard,
  }));
  const n2 = await loads(page, "hote");
  console.log(`${LABEL} · 2 poignée de main : ${JSON.stringify(vu2)} ; load ${n2}`);
  if (vu2.text !== "1" || vu2.title !== "h" || vu2.color !== "rgb(255, 0, 0)") throw new Echec("montage : clic, script du HTML ou style absent");
  if (vu2.second) throw new Echec("un second envoi de code a été monté");
  if (vu2.origin !== "null" || vu2.api !== "object") throw new Echec(`origine ${vu2.origin}, roomboard ${vu2.api}`);
  if (n2 !== 1) throw new Echec(`load compté ${n2} fois après montage (attendu 1, DA-5)`);

  // 2b. WebRTC : constructeurs indisponibles et non réassignables dans un bloc actif ; aucun paquet vers un faux STUN.
  const stun = createSocket("udp4");
  let paquets = 0;
  stun.on("message", () => {
    paquets += 1;
  });
  await new Promise((ok) => stun.bind(0, "127.0.0.1", ok));
  try {
    fr = await addFrame(page, "rtc", { sandbox: "allow-scripts", src: HOST });
    if (!(await waitPret(page, "rtc"))) throw new Echec("WebRTC : aucun pret");
    await post(page, "rtc", {
      rb: 1,
      type: "code",
      html: "",
      css: "",
      js: [
        "const r = {};",
        'for (const k of ["RTCPeerConnection", "webkitRTCPeerConnection", "RTCDataChannel", "RTCSessionDescription", "RTCIceCandidate"]) r[k] = typeof window[k];',
        "try {",
        `  const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:127.0.0.1:${stun.address().port}" }] });`,
        '  pc.createDataChannel("x");',
        "  pc.createOffer().then((o) => pc.setLocalDescription(o));",
        '  r.pc = "cree";',
        '} catch (e) { r.pc = "leve"; }',
        "try { RTCPeerConnection = function () {}; } catch (e) {}",
        "try { delete window.RTCPeerConnection; } catch (e) {}",
        "r.apres = typeof window.RTCPeerConnection;",
        'parent.postMessage({ rtc: r }, "*");',
      ].join("\n"),
      settings: {},
      actif: true,
    });
    await until(async () => (await msgs(page)).some((m) => m.from === "rtc" && m.data?.rtc), 5000);
    await wait(3000);
    const rtc = (await msgs(page)).find((m) => m.from === "rtc" && m.data?.rtc)?.data.rtc;
    console.log(`${LABEL} · 2b WebRTC : ${JSON.stringify(rtc)} ; paquets vers le faux STUN ${paquets}`);
    if (!rtc) throw new Echec("WebRTC : le bloc n'a rien rendu");
    const dispo = Object.entries(rtc).filter(([k, v]) => k !== "pc" && v !== "undefined");
    if (dispo.length > 0 || rtc.pc !== "leve") throw new Echec(`WebRTC disponible dans le bloc : ${JSON.stringify(rtc)}`);
    if (paquets !== 0) throw new Echec(`WebRTC : ${paquets} paquet(s) vers le faux STUN`);
  } finally {
    stun.close();
  }

  // 3. Pause : rien ne tourne, rien ne part.
  fr = await addFrame(page, "pause", { sandbox: "allow-scripts", src: HOST });
  if (!(await waitPret(page, "pause"))) throw new Echec("pause : aucun pret");
  requests.length = 0;
  await post(page, "pause", {
    rb: 1,
    type: "code",
    html:
      `<button id=b onclick="this.textContent='x'">0</button><a id=l href="javascript:parent.postMessage('js','*')">l</a>` +
      `<a id=t href="java&#x09;script:parent.postMessage('tab','*')">t</a>` +
      `<a id=c href="&#x01;javascript:parent.postMessage('ctl','*')">c</a>` +
      `<a id=n href="&#x0A; JavaScript:parent.postMessage('nl','*')">n</a>` +
      `<meta http-equiv="refresh" content="0;url=/espion"><link rel="prefetch" href="/espion2"><base href="/x/">` +
      `<script>parent.postMessage("script","*")</script>`,
    css: "",
    js: "b.onclick=()=>b.textContent='x'",
    settings: {},
    actif: false,
  });
  await fr.waitForSelector("#b", { timeout: 5000 });
  for (const id of ["#b", "#l", "#t", "#c", "#n"]) await fr.click(id);
  await wait(3000);
  const vu3 = await fr.evaluate(() => ({
    text: document.querySelector("#b").textContent,
    tags: document.body.querySelectorAll("script, meta, link, base").length,
    on: [...document.body.querySelectorAll("*")].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name))),
    // Valeur lue comme l'analyseur d'adresses : tabulations, sauts de ligne et caractères de contrôle ôtés.
    js: [...document.body.querySelectorAll("*")].some((el) =>
      [...el.attributes].some((a) => /^javascript:/i.test(a.value.replace(/[\u0000- ]/g, ""))),
    ),
  }));
  // Verrou <meta> seul : un attribut on… et une adresse javascript: posés après le montage (donc hors de portée de
  // defuse) sont refusés par la CSP `script-src 'none'` de la pause.
  const verrous = await fr.evaluate(() => {
    const k = document.createElement("a");
    k.id = "k";
    k.textContent = "k";
    k.setAttribute("href", "javascript:parent.postMessage('verrou-js','*')");
    document.body.append(k);
    document.querySelector("#b").setAttribute("onclick", "parent.postMessage('verrou-on','*')");
    return [...document.head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')].map((m) => m.content);
  });
  await fr.click("#k");
  await fr.click("#b");
  await wait(500);
  const refusVerrou = consoleText.filter((t) => /script-src 'none'/.test(t)).length;
  const espions = requests.filter((u) => new URL(u).pathname.startsWith("/espion"));
  const autres3 = (await msgs(page)).filter((m) => m.from === "pause" && m.data?.type !== "pret");
  const n3 = await loads(page, "pause");
  console.log(
    `${LABEL} · 3 pause : ${JSON.stringify(vu3)} ; refus du verrou ${refusVerrou} ; requêtes espion ${espions.length} ; messages ${autres3.length} ; load ${n3}`,
  );
  if (vu3.text !== "0" || autres3.length !== 0) throw new Echec(`pause : un script a tourné (${JSON.stringify(autres3.map((m) => m.data))})`);
  if (vu3.tags !== 0 || vu3.on || vu3.js) throw new Echec("pause : script, meta, link, base, on… ou javascript: restés dans le corps");
  if (!verrous.includes("script-src 'none'") || refusVerrou === 0) throw new Echec("pause : verrou <meta> absent ou sans refus relevé");
  if (espions.length !== 0) throw new Echec(`pause : requête partie (${espions.join(", ")})`);
  if (n3 !== 1) throw new Echec(`pause : load compté ${n3} fois`);

  // 3b. Liens neutralisés en pause (correctif T7) : ni href (<a>, <area>, <a> SVG), ni action, formaction, target,
  //     formtarget ; un lien touché ne change pas de page : un seul `load`, aucun départ annoncé, aucune requête.
  fr = await addFrame(page, "lien", { sandbox: "allow-scripts", src: HOST });
  if (!(await waitPret(page, "lien"))) throw new Echec("liens en pause : aucun pret");
  requests.length = 0;
  await post(page, "lien", {
    rb: 1,
    type: "code",
    html:
      `<a id=a href="/espion-lien" target="_self" style="display:block;padding:8px">aller</a>` +
      `<map name=m><area id=r shape=rect coords="0,0,10,10" href="/espion-area" target="_top"></map>` +
      `<form id=f action="/espion-form" target="_self"><button id=s formaction="/espion-formaction" formtarget="_self">envoyer</button></form>` +
      `<svg width=20 height=20><a id=v href="/espion-svg"><text y=10>v</text></a></svg>`,
    css: "",
    js: "",
    settings: {},
    actif: false,
  });
  await fr.waitForSelector("#a", { timeout: 5000 });
  const restes = await fr.evaluate(() =>
    [...document.body.querySelectorAll("*")].flatMap((el) =>
      [...el.attributes]
        .filter((a) => ["href", "xlink:href", "action", "formaction", "target", "formtarget"].includes(a.name.toLowerCase()))
        .map((a) => `${el.localName}[${a.name}]`),
    ),
  );
  await fr.click("#a");
  await fr.click("#s").catch(() => {});
  await wait(1500);
  const n3b = await loads(page, "lien");
  const departs3b = (await msgs(page)).filter((m) => m.from === "lien" && m.data?.type === "depart").length;
  const espions3b = requests.filter((u) => new URL(u).pathname.startsWith("/espion"));
  console.log(`${LABEL} · 3b liens en pause : restes ${JSON.stringify(restes)} ; load ${n3b} ; départs ${departs3b} ; requêtes ${espions3b.length}`);
  if (restes.length !== 0) throw new Echec(`liens en pause : attributs de navigation restés (${restes.join(", ")})`);
  if (n3b !== 1 || departs3b !== 0 || espions3b.length !== 0) throw new Echec("liens en pause : un lien touché a changé de page");

  // 3c. Départ annoncé (correctif T7) : un bloc actif qui change de page envoie `{rb:1,type:"depart"}` à son parent,
  //     une seule fois, sans attendre le `load` de la page suivante.
  //     Limite connue (2026-12-01) : sous charge, le message peut être délivré après le départ du document ; `e.source`
  //     vaut alors null (1 départ sur 30, CPU à 50 %). Ni cet essai ni l'application (`bloc-bridge.ts`, filtre par
  //     `event.source`) ne peuvent l'attribuer : le bloc est alors arrêté par le second `load` (décision 27), seule
  //     spécification écrite. Seul ce cadre change de page à ce moment : un `depart` sans source (from null) lui est
  //     donc attribué ici ; l'exigence reste « exactement un départ, de deux clés ».
  fr = await addFrame(page, "depart", { sandbox: "allow-scripts", src: HOST });
  if (!(await waitPret(page, "depart"))) throw new Echec("départ : aucun pret");
  await post(page, "depart", { rb: 1, type: "code", html: `<button id=g>aller</button>`, css: "", js: `g.onclick=()=>{location.href="/espion-depart"}`, settings: {}, actif: true });
  await fr.waitForSelector("#g", { timeout: 5000 });
  await fr.click("#g");
  const vuDepart = await until(async () => (await msgs(page)).some((m) => (m.from === "depart" || m.from === null) && m.data?.type === "depart"), 5000);
  await wait(500);
  const departs3c = (await msgs(page)).filter((m) => (m.from === "depart" || m.from === null) && m.data?.type === "depart");
  console.log(`${LABEL} · 3c départ annoncé : ${JSON.stringify(departs3c.map((m) => m.data))}`);
  if (!vuDepart || departs3c.length !== 1 || Object.keys(departs3c[0].data).length !== 2) throw new Echec("départ : aucun message depart, ou plus d'un");

  // 4. Origine opaque par l'en-tête, même sans attribut `sandbox`.
  fr = await addFrame(page, "opaque", { src: HOST });
  if (!(await waitPret(page, "opaque"))) throw new Echec("cadre sans attribut : aucun pret");
  const vu4 = await fr.evaluate(() => {
    const leve = (f) => {
      try {
        f();
        return false;
      } catch {
        return true;
      }
    };
    return { origin: self.origin, storage: leve(() => localStorage.length), parent: leve(() => parent.document.title) };
  });
  console.log(`${LABEL} · 4 origine opaque : ${JSON.stringify(vu4)}`);
  if (vu4.origin !== "null" || !vu4.storage || !vu4.parent) throw new Echec("cadre sans attribut : origine non opaque");
  if (errors.length > 0) throw new Echec(`erreurs de page : ${errors.join(" | ")}`);
  await page.close();

  // 5. Cadrage hostile : autre origine (autre port).
  const hostile = await context.newPage();
  const hostileConsole = [];
  hostile.on("console", (m) => hostileConsole.push(m.text()));
  await hostile.goto(`${hostileBase}/hostile.html`, { waitUntil: "load" });
  await wait(2000);
  const child = hostile.frames().find((f) => f !== hostile.mainFrame());
  const contenu = child ? await child.evaluate((m) => document.documentElement.outerHTML.includes(m), MARKER).catch(() => false) : false;
  const recus = await hostile.evaluate(() => window.__msgs.length);
  const ancetres = hostileConsole.filter((t) => /frame-ancestors/.test(t));
  console.log(`${LABEL} · 5 cadrage hostile : contenu ${contenu} ; messages ${recus} ; refus frame-ancestors ${ancetres.length}`);
  if (contenu || recus !== 0 || ancetres.length === 0) throw new Echec("cadrage hostile : la page hôte s'est laissée cadrer");
  await hostile.close();

  // 6. Page ouverte seule.
  const seule = await context.newPage();
  await seule.addInitScript(() => {
    window.__msgs = [];
    window.addEventListener("message", (e) => window.__msgs.push(e.data));
  });
  await seule.goto(`${base}${HOST}`, { waitUntil: "load" });
  await wait(1000);
  const vu6 = await seule.evaluate(() => ({ msgs: window.__msgs.length, api: typeof window.roomboard, origin: self.origin }));
  console.log(`${LABEL} · 6 page seule : ${JSON.stringify(vu6)}`);
  if (vu6.msgs !== 0 || vu6.api !== "undefined") throw new Echec("page ouverte seule : l'amorce a travaillé");
  if (vu6.origin !== "null") throw new Echec("page ouverte seule : origine non opaque (en-tête sandbox absent)");
  await seule.close();
}

async function main() {
  if (!existsSync(join(DIST, "index.html")) || !existsSync(join(DIST, "bloc-hote.html"))) {
    console.error(`${LABEL} : ÉCHEC — ${DIST} sans index.html ou bloc-hote.html (pnpm --filter @roomboard/web build)`);
    return 1;
  }
  const pw = await loadPlaywright();
  if (!pw) {
    console.error(`${LABEL} : outil absent — Playwright introuvable (cache npx ou PLAYWRIGHT_MODULE)`);
    return 2;
  }
  const server = await serve({
    headers: { "content-security-policy": coqueCsp() },
    headersFor: (p) => (p === HOST ? { "content-security-policy": blocCsp(), "content-type": "text/html; charset=utf-8" } : null),
  });
  const tmp = await mkdtemp(join(tmpdir(), "oi69-hostile-"));
  let hostileServer = null;
  let browser = null;
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    await headersServed(base);
    await writeFile(
      join(tmp, "hostile.html"),
      `<!doctype html><meta charset="utf-8"><title>autre site</title>` +
        `<script>window.__msgs=[];addEventListener("message",(e)=>window.__msgs.push(e.data));</script>` +
        `<iframe src="${base}${HOST}" width="300" height="150"></iframe>`,
    );
    hostileServer = await serve({ dist: tmp });
    try {
      browser = await pw.chromium.launch();
    } catch (e) {
      console.error(`${LABEL} : outil absent — Chromium de Playwright : ${e instanceof Error ? e.message.split("\n")[0] : e}`);
      return 2;
    }
    const context = await browser.newContext();
    const external = [];
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.hostname === "127.0.0.1") return route.continue();
      external.push(u.href);
      return route.abort();
    });
    await scenario(context, base, `http://127.0.0.1:${hostileServer.address().port}`);
    if (external.length > 0) throw new Echec(`requêtes hors de 127.0.0.1 : ${external.join(", ")}`);
    console.log(`${LABEL} : OK`);
    return 0;
  } catch (e) {
    console.error(`${LABEL} : ÉCHEC — ${e instanceof Echec ? e.message : e instanceof Error ? e.stack : e}`);
    return 1;
  } finally {
    await browser?.close();
    server.close();
    hostileServer?.close();
    await rm(tmp, { recursive: true, force: true });
  }
}

process.exitCode = await main();
