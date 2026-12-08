/**
 * Lecture d'une ligne d'opération (cadrage cli, D6) : une commande du cœur telle que la page l'envoie
 * (`{"type":…}`, union `Command` de `core/api.ts`, `points` et `path` en tableaux JSON convertis en `Float32Array`), ou
 * une opération de la CLI (`{"op":…}`). Références sur les chaînes entières : `$n` (1er id de l'opération n, comptée à
 * partir de 1), `$n.k` (k-ième, à partir de 1), `$page:i` (page d'indice i de l'onglet actif), `$tab:i` (onglet d'indice i).
 * Dans toute autre chaîne, `$$` donne un `$` littéral (`"$$1"` est le texte « $1 », jamais une référence).
 */
import type { Command } from "../../web/src/core/api";
import { ARRANGE_HOWS, isArrangeHow } from "../../web/src/core/arrange";
import { CliError } from "./contract";

export const COMMAND_TYPES = [
  "AddPage", "RemovePage", "SetPageMode", "MovePage", "DuplicatePage", "Restack", "Arrange",
  "CommitStroke", "Erase", "Delete", "AddShape", "SetText", "Transform", "AddImage", "AddMedia",
  "SetMedia", "AddModel3d", "SetModel3dView", "SetBackdrop", "FormatText", "SetGrid", "SetZoneGrid", "ApplyBackground", "ApplyGrid", "AddTable", "SetTableCell",
  "InsertTableLine", "RemoveTableLine", "SetTableSizes", "SetTableFill", "MergeTableCells", "SplitTableCell",
  "SetTableShade", "ImportTable", "PlaceInCell", "SetTableLineSizes", "SetTableOptions", "SetCellImage", "SetTableLook", "ReorderTableLines", "Fill", "SetImageParams", "Group", "Ungroup", "SetStyle",
  "SetLinePoints", "AddLinked", "ShapeToPolygon", "Rotate", "SetShapeLabel", "SetNameLists", "SetCurtain", "SetSpotlight",
] as const satisfies readonly Command["type"][];
// Une commande ajoutée à `Command` sans l'être ici casse `tsc` : la CLI suit le cœur (§ 7 du cadrage).
type Missing = Exclude<Command["type"], (typeof COMMAND_TYPES)[number]>;
export const ALL_COMMANDS: [Missing] extends [never] ? true : Missing = true;

export const CLI_OPS = ["undo", "redo", "state", "save", "import", "background", "export", "frame", "tab.new", "tab.open", "tab.select", "tab.close", "tab.list"] as const;
export type CliOpName = (typeof CLI_OPS)[number];

export type Op =
  | { readonly kind: "command"; readonly cmd: Command }
  | { readonly kind: "cli"; readonly op: CliOpName; readonly args: Readonly<Record<string, unknown>> };

export interface RefContext {
  /** Ids retenus de l'opération n (1 = la première) ; undefined si elle n'a pas encore eu lieu. */
  idsOf(n: number): readonly string[] | undefined;
  pageIds(): readonly string[];
  tabIds(): readonly string[];
}

const REF = /^\$(?:(\d+)(?:\.(\d+))?|page:(\d+)|tab:(\d+))$/;
const FLOAT_KEYS = ["points", "path"] as const;
/** Clés converties en `Float32Array`, par commande (trait et gomme) ; ailleurs (`AddShape`, `SetLinePoints`, OG12) les
 *  points restent des nombres du monde, contrôlés de la même façon. */
const FLOAT_KEYS_OF: Readonly<Record<string, readonly string[]>> = { CommitStroke: ["points"], Erase: ["path"] };

export function resolveRefs(v: unknown, ctx: RefContext): unknown {
  if (typeof v === "string") {
    const m = REF.exec(v);
    if (m === null) return v.replaceAll("$$", "$");
    const [, n, k, page, tab] = m;
    let id: string | undefined;
    if (n !== undefined) id = ctx.idsOf(Number(n))?.[k === undefined ? 0 : Number(k) - 1];
    else id = (page !== undefined ? ctx.pageIds() : ctx.tabIds())[Number(page ?? tab)];
    if (id === undefined) throw new CliError("usage", `référence inconnue : ${v}`);
    return id;
  }
  if (Array.isArray(v)) return v.map((x) => resolveRefs(x, ctx));
  if (typeof v === "object" && v !== null) return Object.fromEntries(Object.entries(v).map(([key, x]) => [key, resolveRefs(x, ctx)]));
  return v;
}

function parseJson(line: string): unknown {
  try {
    return JSON.parse(line);
  } catch {
    throw new CliError("usage", `ligne JSON invalide : ${line.slice(0, 80)}`);
  }
}

export function parseOp(line: unknown, ctx: RefContext): Op {
  const raw = typeof line === "string" ? parseJson(line) : line;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new CliError("usage", "opération : objet JSON attendu");
  const v = resolveRefs(raw, ctx) as Record<string, unknown>;
  const type = v["type"];
  if (typeof type === "string") {
    if (!(COMMAND_TYPES as readonly string[]).includes(type)) throw new CliError("usage", `commande du cœur inconnue : ${type}`);
    const cmd: Record<string, unknown> = { ...v };
    for (const key of FLOAT_KEYS) {
      const a = cmd[key];
      if (a === undefined) continue;
      if (!Array.isArray(a) || !a.every((x) => typeof x === "number" && Number.isFinite(x))) {
        throw new CliError("usage", `${key} : tableau de nombres attendu`);
      }
      if (FLOAT_KEYS_OF[type]?.includes(key)) cmd[key] = new Float32Array(a as number[]);
    }
    if (type === "MovePage" || type === "Restack") {
      const to = cmd["to"];
      if (typeof to !== "number" || !Number.isInteger(to) || to < 0) throw new CliError("usage", "to : entier ≥ 0 attendu");
    }
    // OG23 : `how` refusé avant le cœur (code 2), comme `to` ; le cœur lèverait « disposition inconnue » (code 1).
    if (type === "Arrange" && !isArrangeHow(cmd["how"])) throw new CliError("usage", `how : une de ${ARRANGE_HOWS.join(", ")}`);
    // OG33 (lot 2b) : `angle` refusé avant le cœur (code 2), comme `how` d'`Arrange`.
    if (type === "Rotate" && (typeof cmd["angle"] !== "number" || !Number.isFinite(cmd["angle"]))) throw new CliError("usage", "angle : nombre fini attendu (degrés)");
    // OH15 : `lists` refusé avant le cœur (code 2) s'il n'a pas la forme [{ id, title, names: [chaînes] }] ; les bornes
    // restent au cœur (BadNames, code 1).
    if (type === "SetNameLists") {
      const ls = cmd["lists"];
      const ok = Array.isArray(ls) && ls.every((l: unknown) => {
        const r = l as Record<string, unknown> | null;
        return typeof r === "object" && r !== null && typeof r["id"] === "string" && typeof r["title"] === "string" && Array.isArray(r["names"]) && (r["names"] as unknown[]).every((n) => typeof n === "string");
      });
      if (!ok) throw new CliError("usage", "lists : tableau de { id, title, names : [chaînes] } attendu");
    }
    return { kind: "command", cmd: cmd as unknown as Command };
  }
  const op = v["op"];
  if (typeof op === "string" && (CLI_OPS as readonly string[]).includes(op)) return { kind: "cli", op: op as CliOpName, args: v };
  throw new CliError("usage", `opération inconnue : ${JSON.stringify(raw).slice(0, 80)}`);
}

export function optString(args: Readonly<Record<string, unknown>>, key: string): string | undefined {
  const v = args[key];
  if (v === undefined) return undefined;
  if (typeof v !== "string") throw new CliError("usage", `${key} : chaîne attendue`);
  return v;
}

export function needString(args: Readonly<Record<string, unknown>>, key: string): string {
  const v = optString(args, key);
  if (v === undefined) throw new CliError("usage", `${key} : champ exigé`);
  return v;
}
