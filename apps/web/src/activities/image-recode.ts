// Image choisie par l'enseignant → texte `data:` léger pour une case d'activité : côté de 640 au plus, JPEG à 0,8.
export const IMAGE_SIDE = 640;
export const IMAGE_QUALITY = 0.8;

export async function recodeImage(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, IMAGE_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * k));
  canvas.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    bmp.close();
    throw new Error("image");
  }
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", IMAGE_QUALITY);
}
