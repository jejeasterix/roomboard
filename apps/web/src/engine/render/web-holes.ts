/**
 * Trous de scène (OI69, T12, DA-8) : un cadre de page web au repos est monté sous les canvas ; le canvas de scène
 * perce la boîte de l'image web correspondante pour laisser voir la page, et l'encre posée au-dessus reste visible.
 */
export interface WebHoles {
  /** Vrai si le cadre vivant de cet élément est monté au repos, sous les canvas. */
  live(id: string): boolean;
}
