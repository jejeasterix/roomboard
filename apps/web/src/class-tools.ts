// OH12 (DA-1) : registre de la boîte « Outils de classe ». Chaque entrée renvoie à TOOL_TABLE ou ACTION_TABLE ; un outil
// des lots B à F = une entrée de table, un gestionnaire ACTIONS, une icône et une ligne ici, sans toucher la planche.
import type { FadeDelay } from "./engine/fading-ink";
import type { InkFade } from "./engine/item-style";
import { ACTION_TABLE, TOOL_TABLE, type ToolItem } from "./toolbar";

export interface ClassTool { readonly item: ToolItem; readonly hint?: string }

const tool = (id: string): ToolItem => Object.freeze({ id, kind: "tool", tool: id, label: TOOL_TABLE[id]!.label, requires: [], rest: {} });
const action = (id: string): ToolItem => Object.freeze({ id, kind: "action", action: id, label: ACTION_TABLE[id]!.label, requires: [], rest: {} });

export const CLASS_TOOLS: readonly ClassTool[] = Object.freeze([
  { item: tool("laser") },
  { item: action("ephemeral-pen"), hint: "l'encre qui s'efface seule" },
  { item: action("present") },
]);

export function classToolItems(): readonly ToolItem[] {
  return CLASS_TOOLS.map((c) => c.item);
}

/** Délai que pose « Stylo éphémère » : le réglage en cours s'il s'efface, sinon le dernier choisi, sinon « 10 ». */
export function ephemeralFade(current: InkFade, last: FadeDelay | null): FadeDelay {
  return current !== "off" ? current : last ?? "10";
}
