import { originOf } from "./profile-edit";
import { uniqueId, type Profile, type ToolItem, type Toolbar } from "./toolbar";
import { CATALOG_ADDITIONS, PROFILE_CATALOG } from "./toolbar-profiles";

/** Clé d'un bouton : son action ou son outil (un séparateur ou une zone n'en a pas). */
const keyOf = (it: ToolItem): string | undefined => it.action ?? it.tool;

/**
 * OI76 : rend à un profil enregistré les boutons ajoutés à son profil de départ (`originOf`) depuis sa version du
 * catalogue (`Profile.catalog`, absente : 0), à leur place dans le profil de départ, avec les séparateurs qui les
 * précèdent. Un bouton déjà présent (même déplacé) n'est pas doublé ; un bouton absent alors que la marque le
 * connaissait a été retiré par l'utilisateur et ne revient pas. Barre de départ absente du profil : rien n'est ajouté.
 * Marque posée à `PROFILE_CATALOG` ; idempotente ; un profil plus récent est rendu tel quel.
 */
export function upgradeProfile(p: Profile, builtins: readonly Profile[]): Profile {
  const from = p.catalog ?? 0;
  if (from >= PROFILE_CATALOG) return p;
  const wanted = new Set(CATALOG_ADDITIONS.slice(from).flat());
  const items = (bars: readonly Toolbar[]) => bars.flatMap((b) => b.groups.flatMap((g) => g.items));
  const present = new Set(items(p.toolbars).map(keyOf));
  const taken = new Set(items(p.toolbars).map((it) => it.id));
  let toolbars = p.toolbars;

  for (const bar of originOf(p, builtins).toolbars) {
    for (const group of bar.groups) {
      group.items.forEach((it, index) => {
        const key = keyOf(it);
        if (key === undefined || !wanted.has(key) || present.has(key)) return;
        const target = toolbars.find((b) => b.id === bar.id) ?? toolbars.find((b) => b.role === bar.role);
        if (target === undefined) return;
        // Séparateurs posés juste avant le bouton dans le profil de départ, s'ils manquent.
        let start = index;
        while (start > 0 && group.items[start - 1]!.kind === "separator") start--;
        const seps = group.items.slice(start, index).filter((s) => !taken.has(s.id));
        const added = [...seps, { ...it, id: uniqueId(it.id, taken) }];
        for (const a of added) taken.add(a.id);
        present.add(key);
        toolbars = toolbars.map((b) => (b === target ? insert(b, group.id, group.items.slice(0, start), added) : b));
      });
    }
  }
  return { ...p, catalog: PROFILE_CATALOG, toolbars };
}

/** Pose `added` dans le groupe `groupId` de `bar`, après le dernier élément de `before` qu'il contient (sinon en tête) ;
 *  groupe absent : nouveau groupe en fin de barre. */
function insert(bar: Toolbar, groupId: string, before: readonly ToolItem[], added: readonly ToolItem[]): Toolbar {
  const group = bar.groups.find((g) => g.id === groupId);
  if (group === undefined) return { ...bar, groups: [...bar.groups, { id: groupId, items: added, rest: {} }] };
  const ids = new Set(before.map((it) => it.id));
  const at = group.items.reduce((last, it, i) => (ids.has(it.id) ? i + 1 : last), 0);
  const items = [...group.items.slice(0, at), ...added, ...group.items.slice(at)];
  return { ...bar, groups: bar.groups.map((g) => (g === group ? { ...g, items } : g)) };
}
