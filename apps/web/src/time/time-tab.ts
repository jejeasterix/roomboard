// OH14 (DA-3) : onglets de la fenêtre du temps ; partagé par le registre (toolbar-host), la séance et la fenêtre.
export type TimeTab = "timer" | "stopwatch" | "clock";
export const TIME_TABS: readonly TimeTab[] = Object.freeze(["timer", "stopwatch", "clock"]);
