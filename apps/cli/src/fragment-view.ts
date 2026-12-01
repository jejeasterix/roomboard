/**
 * Vue sans écran d'une page de la CLI (cadrage cli-lot2, D17, D18) : le port `FragmentTab` de `fragments.ts` sur un
 * onglet de la CLI et une page ; scène fixe 1920 × 1080 et caméra identité (H7) ; un refus du cœur devient un avis.
 */
import { createFragmentOps, type FragmentOps, type FragmentTab } from "../../web/src/app/fragments";
import type { ContainerIO } from "../../web/src/app/container-io";
import type { Change, CoreFactory } from "../../web/src/core/api";
import { PAGE_HEIGHT, PAGE_WIDTH } from "../../web/src/core/api";
import { IDENTITY } from "../../web/src/engine/camera";
import { mergeChanges, settleInserted, type Tally } from "../../web/src/engine/frames";
import { APP_VERSION, messageOf } from "../../web/src/platform/controller";
import { anchorOf, type StageRect } from "../../web/src/platform/image-import";
import type { CliTab } from "./session";

export const SCENE: StageRect = Object.freeze({ left: 0, top: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT });

export interface CliPage {
  readonly tab: CliTab;
  readonly page: string;
}

/** `lot` : compteur partagé avec la session ; une insertion qui range des cadres arrivés y laisse ses étapes du cœur
 *  (insertion, décalage, rang) pour que l'opération soit un seul lot d'annulation (`session.ts`, `trackLot`). */
export function cliView(p: CliPage, notices: string[], lot?: Tally): FragmentTab {
  const { tab, page } = p;
  const guard = (f: () => Change): Change | null => {
    try {
      return f();
    } catch (e) {
      notices.push(messageOf(e));
      return null;
    }
  };
  return {
    assets: tab.assets,
    doc: tab.doc,
    state: () => ({ page, selection: [] }),
    anchor: (at) => anchorOf(SCENE, IDENTITY, at),
    run: (cmd) => guard(() => tab.doc.apply(cmd)),
    // OI68 (D31) : même rangement que le web (`engine.ts`, `insertFragment`) : un cadre arrivé qui chevaucherait se
    // décale à droite du cadre le plus à droite, puis se range à la suite des diapos.
    insertFragment: (src, dx, dy) =>
      guard(() => {
        const t: Tally = { steps: 0 };
        try {
          const before = tab.doc.version();
          const inserted = tab.doc.insertFragment(src, page, dx, dy);
          if (tab.doc.version() !== before) t.steps += 1;
          const settled = settleInserted(tab.doc, page, inserted.ids, t);
          return settled === null ? inserted : { ...mergeChanges(inserted, settled), ids: inserted.ids };
        } finally {
          if (lot !== undefined && t.steps > 1) lot.steps += t.steps;
        }
      }),
    insertPages: (src) => guard(() => tab.doc.insertPages(src, page)),
  };
}

export function cliFragments(deps: { readonly io: ContainerIO; readonly core: Pick<CoreFactory, "blank">; now(): string; readonly notices: string[]; readonly lot?: Tally }): FragmentOps<CliPage> {
  return createFragmentOps<CliPage>({
    io: deps.io,
    core: deps.core,
    now: () => deps.now(),
    appVersion: APP_VERSION,
    say: async (m) => {
      deps.notices.push(m);
    },
    alive: () => true,
    view: (p) => cliView(p, deps.notices, deps.lot),
  });
}
