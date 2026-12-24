/* D&D short and long rests: pure rules, no saving. Hit Dice are typed on the
 * sheet as free text ("5d10", "3d10 + 2d6"), so spent dice are counted apart,
 * per die size, in stats.hitDiceUsed. */

export interface HitDicePool {
	/** "d10" */
	die: string;
	sides: number;
	total: number;
	left: number;
}

/** A bare "d8" means one die per level. */
export const hitDicePools = (stats: Pick<Stats, "hitDice" | "hitDiceUsed">, level: number): HitDicePool[] => {
	const totals = new Map<number, number>();
	for (const m of String(stats.hitDice ?? "").matchAll(/(\d*)\s*d\s*(\d+)/gi)) {
		const sides = parseInt(m[2]);
		const count = m[1] ? parseInt(m[1]) : level || 1;
		if (sides > 0 && count > 0) totals.set(sides, (totals.get(sides) ?? 0) + count);
	}
	return [...totals]
		.sort((a, b) => b[0] - a[0])
		.map(([sides, total]) => {
			const die = `d${sides}`;
			return { die, sides, total, left: Math.max(0, total - (stats.hitDiceUsed?.[die] ?? 0)) };
		});
};

/** One roll per spent die; each heals its result + CON modifier, never below 0. */
export const rollHitDice = (spend: Record<string, number>, conMod: number, random: () => number = Math.random): number => {
	let healed = 0;
	for (const [die, count] of Object.entries(spend)) {
		const sides = parseInt(die.slice(1));
		for (let i = 0; i < count; i++) healed += Math.max(0, 1 + Math.floor(random() * sides) + conMod);
	}
	return healed;
};

const restoreSlots = (slots: SpellSlots): SpellSlots => ({
	...slots,
	slots: Object.fromEntries(Object.entries(slots.slots).map(([lv, s]) => [lv, { ...s, used: 0 }])),
});

export type DndRestPatch = Partial<Pick<Character, "currentHP" | "stats" | "spellSlots">>;

export const shortRest = (
	character: Character,
	{ spend, healed, slots }: { spend: Record<string, number>; healed: number; slots: boolean },
): DndRestPatch => {
	const { stats } = character;
	const used = { ...stats.hitDiceUsed };
	for (const pool of hitDicePools(stats, character.characterProfile.level)) {
		const count = Math.min(spend[pool.die] ?? 0, pool.left);
		if (count > 0) used[pool.die] = pool.total - pool.left + count;
	}
	const before = character.currentHP ?? 0;
	const currentHP = Math.max(before, Math.min(stats.maxHP ?? 0, before + Math.max(0, healed)));
	return {
		currentHP,
		stats: { ...stats, hitDiceUsed: used, ...(currentHP > 0 && { deathSaves: { succ: 0, fail: 0 } }) },
		...(slots && character.spellSlots && { spellSlots: restoreSlots(character.spellSlots) }),
	};
};

/** Hit Dice a long rest gives back, largest first: all of them, or (2014 rules)
 *  up to half the character's total, at least one. */
export const hitDiceRegained = (pools: HitDicePool[], all: boolean): Record<string, number> => {
	const total = pools.reduce((n, p) => n + p.total, 0);
	let budget = all ? total : Math.max(1, Math.floor(total / 2));
	const regained: Record<string, number> = {};
	for (const pool of pools) {
		const back = Math.min(budget, pool.total - pool.left);
		if (back > 0) regained[pool.die] = back;
		budget -= Math.max(0, back);
	}
	return regained;
};

export const longRest = (character: Character, { allHitDice }: { allHitDice: boolean }): DndRestPatch => {
	const { stats } = character;
	const pools = hitDicePools(stats, character.characterProfile.level);
	const regained = hitDiceRegained(pools, allHitDice);
	return {
		currentHP: Math.max(character.currentHP ?? 0, stats.maxHP ?? 0),
		stats: {
			...stats,
			tempHP: 0,
			deathSaves: { succ: 0, fail: 0 },
			hitDiceUsed: Object.fromEntries(pools.map((p) => [p.die, p.total - p.left - (regained[p.die] ?? 0)])),
		},
		...(character.spellSlots && { spellSlots: restoreSlots(character.spellSlots) }),
	};
};
