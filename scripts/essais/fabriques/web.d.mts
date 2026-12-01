// Types de la fabrique des éléments web d'essai (OI69, T9), `web.mjs`.
export const FALSE_MARK: string;
export function webPng(spec: { readonly content: Record<string, unknown>; readonly w?: number; readonly h?: number }): Uint8Array;
export function boardWithWeb(base: Uint8Array, items: ReadonlyArray<{ readonly content: Record<string, unknown>; readonly w?: number; readonly h?: number }>): Uint8Array;
