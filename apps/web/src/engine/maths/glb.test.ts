import { describe, expect, it } from "vitest";
import { glbJsonText } from "../../platform/model3d-import";
import { glb } from "./glb";

describe("OH49 — écrivain GLB partagé", () => {
  it("OH49 glb : en-tête glTF, version 2, longueur totale multiple de 4, bloc JSON relu", () => {
    const bytes = glb({ a: 1 });
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(String.fromCharCode(...bytes.subarray(0, 4))).toBe("glTF");
    expect(v.getUint32(4, true)).toBe(2);
    expect(v.getUint32(8, true)).toBe(bytes.length);
    expect(bytes.length % 4).toBe(0);
    expect((glbJsonText(bytes) ?? "").trimEnd()).toBe('{"a":1}');
  });
  it("OH49 glb : avec bloc binaire, complété à 4 octets, longueur déclarée exacte", () => {
    const bytes = glb({ a: 1 }, new Uint8Array([1, 2, 3]));
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(bytes.length % 4).toBe(0);
    expect(v.getUint32(8, true)).toBe(bytes.length);
    expect(bytes[bytes.length - 4]).toBe(1);
    expect(bytes[bytes.length - 1]).toBe(0);
  });
});
