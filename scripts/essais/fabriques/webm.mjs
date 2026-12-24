// OS73 : WebM VP8 animé (couleurs et barre qui avance), fabriqué par le MediaRecorder de la page : aucun fichier téléchargé.
export async function webmAnime(context, seconds = 3) {
  const p = await context.newPage();
  try {
    await p.goto("about:blank");
    const data = await p.evaluate(
      (seconds) =>
        new Promise((resolve, reject) => {
          const c = document.createElement("canvas");
          c.width = 320;
          c.height = 180;
          const g = c.getContext("2d");
          const colors = ["#b91c1c", "#15803d", "#1d4ed8", "#a16207", "#7e22ce"];
          let i = 0;
          const paint = () => {
            g.fillStyle = colors[Math.floor(i / 8) % colors.length];
            g.fillRect(0, 0, 320, 180);
            g.fillStyle = "#ffffff";
            g.fillRect((i * 7) % 300, 70, 20, 40);
            i++;
          };
          paint();
          const rec = new MediaRecorder(c.captureStream(30), { mimeType: "video/webm;codecs=vp8" });
          const chunks = [];
          rec.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
          rec.onerror = () => reject(new Error("MediaRecorder en erreur"));
          rec.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer())));
          const timer = setInterval(paint, 33);
          rec.start(100);
          setTimeout(() => {
            clearInterval(timer);
            rec.stop();
          }, seconds * 1000);
        }),
      seconds,
    );
    return Buffer.from(data);
  } finally {
    await p.close();
  }
}
