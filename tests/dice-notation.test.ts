import { expect, test } from "vitest";
import { parseBonus, parseDamage, signed } from "../src/utilities/diceNotation";

test("reads a hit bonus however it's typed", () => {
	const cases: [string | undefined, number | null][] = [["+6", 6], ["6", 6], ["+ 6 to hit", 6], ["-1", -1], ["−2", -2], ["0", 0], ["DC 15", null], ["STR", null], ["", null], [undefined, null]];
	for (const [text, want] of cases) expect(parseBonus(text), String(text)).toBe(want);
});

test("reads damage dice and their bonus", () => {
	expect(parseDamage("1d8+3")).toEqual({ dice: [{ qty: 1, sides: 8 }], mod: 3 });
	expect(parseDamage("2d6 + 1d4 − 1 fire")).toEqual({ dice: [{ qty: 2, sides: 6 }, { qty: 1, sides: 4 }], mod: -1 });
	expect(parseDamage("D10 slashing")).toEqual({ dice: [{ qty: 1, sides: 10 }], mod: 0 });
	expect(parseDamage("5")).toBeNull();
	expect(parseDamage("")).toBeNull();
});

test("shows a sign on every bonus", () => {
	expect([signed(3), signed(0), signed(-2)]).toEqual(["+3", "+0", "−2"]);
});
