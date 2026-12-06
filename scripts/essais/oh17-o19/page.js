// Essai O19 (OH17) : joué dans la page de RoomBoard. Rend un objet JSON dans window.__o19.
window.__o19 = null;
(async () => {
  const r = { ua: navigator.userAgent, mediaRecorder: typeof MediaRecorder !== "undefined",
    captureStream: typeof HTMLCanvasElement !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function" };
  const TYPES = ["video/webm", "video/webm;codecs=vp8", "video/webm;codecs=vp9", "video/webm;codecs=vp8,opus", "video/mp4", "video/mp4;codecs=avc1"];
  r.types = {};
  for (const t of TYPES) r.types[t] = r.mediaRecorder && typeof MediaRecorder.isTypeSupported === "function" ? MediaRecorder.isTypeSupported(t) : false;
  try {
    const scene = document.querySelector("#scene");
    const inter = document.querySelector("#interaction");
    r.scene = scene ? `${scene.width}x${scene.height} ${scene.getContext ? "" : ""}` : "absent";
    if (!r.mediaRecorder || !r.captureStream || !scene) { window.__o19 = r; return; }
    // 1. captureStream direct de #scene (montage écarté par OH24/OH30)
    // 2. canvas tiers recopié à chaque image
    const c = document.createElement("canvas");
    c.width = scene.width; c.height = scene.height;
    const ctx = c.getContext("2d");
    let run = true;
    const loop = () => { if (!run) return; ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(scene, 0, 0); if (inter) ctx.drawImage(inter, 0, 0); requestAnimationFrame(loop); };
    loop();
    const stream = c.captureStream(30);
    const type = TYPES.filter((t) => t.startsWith("video/webm")).find((t) => r.types[t]) ?? "";
    r.choisi = type || "(défaut du moteur)";
    const rec = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise((ok) => { rec.onstop = ok; });
    rec.onerror = (e) => { r.erreur = String(e.error || e); };
    rec.start(500);
    await new Promise((ok) => setTimeout(ok, 1500));
    if (typeof rec.pause === "function") { rec.pause(); r.pause = rec.state; await new Promise((ok) => setTimeout(ok, 500)); rec.resume(); }
    await new Promise((ok) => setTimeout(ok, 1500));
    rec.stop();
    await stopped;
    run = false;
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(chunks, { type: rec.mimeType || type });
    r.mimeType = rec.mimeType; r.octets = blob.size;
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    r.base64 = btoa(s);
  } catch (e) { r.erreur = `${e && e.name}: ${e && e.message}`; }
  window.__o19 = r;
})();
