import { describe } from "vitest";
import { thousandThrows } from "../../test-support/dice-throws";

describe("OT76 : hasard montré juste", () => {
  thousandThrows("mélange de six dés", ["d4", "d6", "d8", "d10", "d12", "d20"]);
});
