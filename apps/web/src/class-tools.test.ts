import { describe, expect, it } from "vitest";
import { ACTIONS } from "./app/toolbar-host";
import { CLASS_TOOLS, classToolItems, ephemeralFade } from "./class-tools";
import { ACTION_TABLE, TOOL_TABLE } from "./toolbar";
import { ACTION_ICONS, ICONS, TOOL_ICONS } from "./ui/icons";

describe("registre des outils de classe (OH12, DA-1)", () => {
  it("trois outils, dans l'ordre de la planche", () => {
    expect(classToolItems().map((i) => i.id)).toEqual(["laser", "ephemeral-pen", "present"]);
    expect(classToolItems().map((i) => i.label)).toEqual(["Pointeur laser", "Stylo éphémère", "Présenter"]);
    expect(CLASS_TOOLS.find((c) => c.item.id === "ephemeral-pen")?.hint).toBe("l'encre qui s'efface seule");
  });
  it("chaque outil de classe a sa table, son icône et son gestionnaire", () => {
    for (const { item } of CLASS_TOOLS) {
      if (item.kind === "tool") {
        expect(Object.hasOwn(TOOL_TABLE, item.tool!), item.id).toBe(true);
        expect(Object.hasOwn(ICONS, TOOL_ICONS[item.tool!]!), item.id).toBe(true);
      } else {
        expect(item.kind).toBe("action");
        expect(Object.hasOwn(ACTION_TABLE, item.action!), item.id).toBe(true);
        expect(Object.hasOwn(ICONS, ACTION_ICONS[item.action!]!), item.id).toBe(true);
        expect(typeof ACTIONS[item.action!], item.id).toBe("function");
      }
      expect(item.requires).toEqual([]);
    }
  });
  it("le bouton de la boîte a sa table, son icône et son gestionnaire", () => {
    expect(ACTION_TABLE["class-tools"]?.label).toBe("Outils de classe");
    expect(ACTION_ICONS["class-tools"]).toBe("toolbox");
    expect(typeof ACTIONS["class-tools"]).toBe("function");
  });
  it("ephemeralFade : réglage en cours, sinon dernier délai, sinon 10 s", () => {
    expect(ephemeralFade("3", null)).toBe("3");
    expect(ephemeralFade("off", "30")).toBe("30");
    expect(ephemeralFade("off", null)).toBe("10");
  });
});
