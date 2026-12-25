import { describe } from "vitest";
import { thousandThrows } from "../../test-support/dice-throws";

describe("OT76 : hasard montré juste", () => {
  thousandThrows("deux d10", ["d10", "d10"]);
  thousandThrows("deux d12", ["d12", "d12"]);
  thousandThrows("deux d20", ["d20", "d20"]);
});
