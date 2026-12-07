import { describe, expect, it } from "vitest";
import { webCryptoHasher } from "../core/asset-store";
import { sha256Hex } from "./sha256";

const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

describe("sha256Hex (OK16, DA-2 : empreinte sans attente)", () => {
  it("vecteurs FIPS 180-2", () => {
    expect(sha256Hex(utf8(""))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex(utf8("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex(utf8("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"))).toBe("248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1");
  });
  it("même empreinte que Web Crypto, aux bords des blocs de 64 octets", async () => {
    for (const n of [55, 56, 63, 64, 65, 119, 120, 1000, 70_001]) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) & 255);
      expect(sha256Hex(bytes)).toBe(await webCryptoHasher(new Blob([bytes])));
    }
  });
});
