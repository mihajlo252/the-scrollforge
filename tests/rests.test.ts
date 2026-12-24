import { describe, expect, test } from "vitest";
import { hitDicePools, hitDiceRegained, longRest, rollHitDice, shortRest } from "../src/utilities/dndRest";
import { applyRest, restPerks } from "../src/utilities/daggerheartRest";

const fighter = (stats = {}, extra = {}): any => ({
	characterProfile: { class: "Fighter", level: 5 },
	currentHP: 10,
	stats: { hitDice: "5d10", maxHP: 44, ...stats },
	...extra,
});

describe("D&D", () => {
	test("reads Hit Dice as typed", () => {
		const read = (hitDice: string, used?: any) => hitDicePools({ hitDice, hitDiceUsed: used }, 5).map((p) => `${p.left}/${p.total}${p.die}`);
		expect(read("5d10")).toEqual(["5/5d10"]);
		expect(read("2d6 + 3D10", { d10: 1 })).toEqual(["2/3d10", "2/2d6"]);
		expect(read("d8")).toEqual(["5/5d8"]);
		expect(read("")).toEqual([]);
		expect(read("5d10", { d10: 9 })).toEqual(["0/5d10"]);
	});

	test("each Hit Die adds CON and never heals below 0", () => {
		expect(rollHitDice({ d10: 2 }, 3, () => 0.5)).toBe(18);
		expect(rollHitDice({ d6: 2 }, -3, () => 0)).toBe(0);
	});

	test("short rest spends dice and heals up to the maximum", () => {
		const r = shortRest(fighter({ deathSaves: { succ: 1, fail: 2 } }), { spend: { d10: 2 }, healed: 50, slots: false });
		expect(r.currentHP).toBe(44);
		expect(r.stats?.hitDiceUsed).toEqual({ d10: 2 });
		expect(r.stats?.deathSaves).toEqual({ succ: 0, fail: 0 });
		expect(r.spellSlots).toBeUndefined();
	});

	test("short rest restores slots only when asked", () => {
		const slots = { ability: "cha", slots: { "3": { total: 2, used: 2 } } };
		const r = shortRest(fighter({}, { spellSlots: slots }), { spend: {}, healed: 0, slots: true });
		expect(r.spellSlots?.slots["3"]).toEqual({ total: 2, used: 0 });
	});

	test("long rest gives back half the Hit Dice, or all with 2024 rules", () => {
		const pools = hitDicePools({ hitDice: "5d10", hitDiceUsed: { d10: 4 } }, 5);
		expect(hitDiceRegained(pools, false)).toEqual({ d10: 2 });
		expect(hitDiceRegained(pools, true)).toEqual({ d10: 4 });
		expect(hitDiceRegained(hitDicePools({ hitDice: "1d8", hitDiceUsed: { d8: 1 } }, 1), false)).toEqual({ d8: 1 });
	});

	test("long rest resets everything else", () => {
		const r = longRest(fighter({ tempHP: 6, hitDiceUsed: { d10: 5 }, ac: 18 }), { allHitDice: false });
		expect(r.currentHP).toBe(44);
		expect(r.stats).toMatchObject({ tempHP: 0, ac: 18, hitDiceUsed: { d10: 3 }, deathSaves: { succ: 0, fail: 0 } });
	});
});

const hero = (level = 5, ancestry = "Human"): any => ({
	characterProfile: { class: "Guardian", level, ancestry },
	dhVitals: { hp: { total: 8, marked: 2 }, stress: { total: 6, marked: 5 }, armorSlots: { total: 4, marked: 4 }, hope: { total: 6, marked: 5 }, conditions: ["Vulnerable"] },
});
const rest = (h: any, moves: any[], withParty = false) => applyRest(h, moves, { withParty, armorSlotTotal: 4 });

describe("Daggerheart", () => {
	test("short moves clear 1d4 + tier; HP counts what remains", () => {
		const v = rest(hero(), [{ id: "hp", roll: 2 }, { id: "stress", roll: 1 }]); // level 5 = tier 3
		expect(v.hp.marked).toBe(7);
		expect(v.stress.marked).toBe(1);
		expect(v.armorSlots.marked).toBe(4);
		expect(v.conditions).toEqual(["Vulnerable"]);
	});

	test("nothing goes past its limits", () => {
		const v = rest(hero(), [{ id: "hp", roll: 4 }, { id: "hp", roll: 4 }, { id: "armor", roll: 4 }, { id: "prepare" }], true);
		expect([v.hp.marked, v.armorSlots.marked, v.hope.marked]).toEqual([8, 0, 6]);
	});

	test("long moves clear everything", () => {
		const v = rest(hero(), [{ id: "hpAll" }, { id: "stressAll" }, { id: "armorAll" }]);
		expect([v.hp.marked, v.stress.marked, v.armorSlots.marked]).toEqual([8, 0, 0]);
	});

	test("Elves get an extra move and Clanks a long move on a short rest", () => {
		expect(restPerks(hero(1, "Elf"))).toEqual({ extraMoves: 1, longMoveOnShort: false });
		expect(restPerks(hero(1, "Clank"))).toEqual({ extraMoves: 0, longMoveOnShort: true });
		expect(restPerks(hero(1, "Human"))).toEqual({ extraMoves: 0, longMoveOnShort: false });
	});
});
