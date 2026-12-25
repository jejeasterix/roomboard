import { describe } from "vitest";
import { thousandThrows } from "../../test-support/dice-throws";

describe("OT76 : hasard montré juste", () => {
  thousandThrows("deux d4", ["d4", "d4"]);
  thousandThrows("deux d6", ["d6", "d6"]);
  thousandThrows("deux d8", ["d8", "d8"]);
});
