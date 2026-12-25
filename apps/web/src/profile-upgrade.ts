import { itemIds, originOf } from "./profile-edit";
import { uniqueId, type Profile, type ToolItem, type Toolbar } from "./toolbar";
import { CATALOG_ADDITIONS, PROFILE_CATALOG, SIMPLE_BEFORE_OT37, SIMPLE_PROFILE_ID } from "./toolbar-profiles";

/** Clé d'un bouton : son action ou son outil (un séparateur ou une zone n'en a pas). */
const keyOf = (it: ToolItem): string | undefined => it.action ?? it.tool;

/**
 * OI76 : rend à un profil enregistré les boutons ajoutés à son profil de départ (`originOf`) depuis sa version du
 * catalogue (`Profile.catalog`, absente : 0), à leur place dans le profil de départ, avec les séparateurs qui les
 * précèdent. Un bouton déjà présent (même déplacé) n'est pas doublé ; un bouton absent alors que la marque le
 * connaissait a été retiré par l'utilisateur et ne revient pas. Barre ou groupe de départ absent du profil : rien
 * n'est ajouté. Marque posée à `PROFILE_CATALOG` ; idempotente ; un profil plus récent est rendu tel quel.
 */
export function upgradeProfile(p: Profile, builtins: readonly Profile[]): Profile {
  const from = p.catalog ?? 0;
  if (from >= PROFILE_CATALOG) return p;
  const wanted = new Set(CATALOG_ADDITIONS.slice(from).flat());
  const present = new Set(p.toolbars.flatMap((b) => b.groups.flatMap((g) => g.items.map(keyOf))));
  const taken = itemIds(p);
  const origin = originOf(p, builtins);
  // OT37 : une copie de « Simple » écrite avant sa refonte se complète d'après le « Simple » de son temps.
  const model = origin.id === SIMPLE_PROFILE_ID && from <= SIMPLE_BEFORE_OT37.until ? SIMPLE_BEFORE_OT37.toolbars : origin.toolbars;
  const missing = model.flatMap((bar) =>
    bar.groups.flatMap((group) =>
      group.items.flatMap((it, index) => {
        const key = keyOf(it);
        return key !== undefined && wanted.has(key) && !present.has(key) ? [{ bar, group, index }] : [];
      }),
    ),
  );
  const toolbars = missing.reduce((bars, { bar, group, index }) => {
    const target = bars.find((b) => b.id === bar.id) ?? bars.find((b) => b.role === bar.role);
    if (target === undefined || !target.groups.some((g) => g.id === group.id)) return bars;
    // Séparateurs posés juste avant le bouton dans le profil de départ, s'ils manquent.
    let start = index;
    while (start > 0 && group.items[start - 1]!.kind === "separator") start--;
    const it = group.items[index]!;
    const added = [...group.items.slice(start, index).filter((s) => !taken.has(s.id)), { ...it, id: uniqueId(it.id, taken) }];
    for (const a of added) taken.add(a.id);
    return bars.map((b) => (b === target ? insert(b, group.id, group.items.slice(0, index), added) : b));
  }, p.toolbars);
  return { ...p, catalog: PROFILE_CATALOG, toolbars };
}

/** Pose `added` dans le groupe `groupId` de `bar`, après le dernier élément de `before` qu'il contient (sinon en tête). */
function insert(bar: Toolbar, groupId: string, before: readonly ToolItem[], added: readonly ToolItem[]): Toolbar {
  const ids = new Set(before.map((it) => it.id));
  return {
    ...bar,
    groups: bar.groups.map((g) => {
      if (g.id !== groupId) return g;
      const at = g.items.reduce((last, it, i) => (ids.has(it.id) ? i + 1 : last), 0);
      return { ...g, items: [...g.items.slice(0, at), ...added, ...g.items.slice(at)] };
    }),
  };
}
