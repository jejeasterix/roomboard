/**
 * OS4 (R7-1) : panique du cœur Wasm. La première lève une `WebAssembly.RuntimeError` ; l'emprunt du document n'est jamais
 * rendu, et tout appel qui l'écrit (tout appel, si la panique a eu lieu pendant une écriture) lève ensuite l'erreur
 * d'emprunt de wasm-bindgen. OS8 : `WasmCoreDocument.write` rouvre alors le document à sa dernière écriture finie, ou lève `CoreLostError`.
 */
/** OS8 : panique au milieu d'une écriture : yrs garde son verrou, le document n'est plus lisible, donc plus enregistrable. */
export class CoreLostError extends Error {
  constructor(cause: unknown) {
    super("document perdu par une panique du cœur", { cause });
  }
}

export const isCorePanic = (e: unknown): boolean =>
  e instanceof CoreLostError || e instanceof WebAssembly.RuntimeError || (e instanceof Error && e.message.startsWith("recursive use of an object"));

/** Cause dite à l'utilisateur à la place du message anglais du module. */
export const CORE_DOWN_MESSAGE = "ce tableau ne répond plus, relancez RoomBoard";
