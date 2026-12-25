// OT76 : ouverture d'un contexte Web Audio, commune au carillon (`chime.ts`) et aux dés (`dice-sound.ts`). Le contexte naît au
// premier appel, fait dans un geste de l'utilisateur (règle de lecture automatique des navigateurs) ; un échec n'est pas rejoué.
type AudioCtor = new () => AudioContext;

/** null sans Web Audio ; sinon rend le contexte, réveillé, ou null s'il ne s'ouvre pas. */
export function audioOpener(win: Window): (() => AudioContext | null) | null {
  const w = win as Window & { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (Ctor === undefined) return null;
  let ctx: AudioContext | null = null;
  let broken = false;
  return () => {
    if (ctx === null && !broken) {
      try {
        ctx = new Ctor();
      } catch {
        broken = true;
        return null;
      }
    }
    if (ctx !== null && ctx.state === "suspended") void ctx.resume().catch(() => undefined);
    return ctx;
  };
}
