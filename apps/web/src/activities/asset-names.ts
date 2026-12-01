// Noms de fichier des éléments web du tableau : pages, blocs de code et activités (OI82). Un seul endroit, repris par la session et l'interface.
import { isWebAssetName } from "../web/web-file";
import { ACTIVITY_ASSET_NAME } from "./activity-file";

export const isActivityOrWebAssetName = (name: string): boolean => isWebAssetName(name) || name === ACTIVITY_ASSET_NAME;
