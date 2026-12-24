import { flattenDescription, getAncestry, tierForLevel } from "./daggerheart";

/* Daggerheart downtime: pure rules, no saving. A rest gives two moves (the same
 * one can be taken twice). Short-rest moves clear 1d4 + tier; long-rest moves
 * clear everything. HP `marked` counts hit points REMAINING on this sheet, while
 * Stress and Armor Slots count boxes marked. */

export type RestKind = "short" | "long";
export type MoveId = "hp" | "stress" | "armor" | "prepare" | "hpAll" | "stressAll" | "armorAll" | "other";

export interface RestMove {
	id: MoveId;
	name: string;
	effect: string;
	/** Clears 1d4 + tier. */
	rolls?: boolean;
}

export const SHORT_MOVES: RestMove[] = [
	{ id: "hp", name: "Tend to Wounds", effect: "Clear 1d4 + tier Hit Points", rolls: true },
	{ id: "stress", name: "Clear Stress", effect: "Clear 1d4 + tier Stress", rolls: true },
	{ id: "armor", name: "Repair Armor", effect: "Clear 1d4 + tier Armor Slots", rolls: true },
	{ id: "prepare", name: "Prepare", effect: "Gain a Hope, or 2 with your party" },
	{ id: "other", name: "Something else", effect: "Help an ally instead. Nothing changes on this sheet" },
];

export const LONG_MOVES: RestMove[] = [
	{ id: "hpAll", name: "Tend to All Wounds", effect: "Clear all Hit Points" },
	{ id: "stressAll", name: "Clear All Stress", effect: "Clear all Stress" },
	{ id: "armorAll", name: "Repair All Armor", effect: "Clear all Armor Slots" },
	{ id: "prepare", name: "Prepare", effect: "Gain a Hope, or 2 with your party" },
	{ id: "other", name: "Something else", effect: "Work on a project or help an ally. Nothing changes on this sheet" },
];

/** What the hero's ancestry changes about resting (Elf, Clank). */
export const restPerks = (character: DaggerheartCharacter): { extraMoves: number; longMoveOnShort: boolean } => {
	const texts = (getAncestry(character.characterProfile.ancestry)?.features ?? []).map((f) => flattenDescription(f.description));
	return {
		extraMoves: texts.filter((t) => /choose an additional downtime move/i.test(t)).length,
		longMoveOnShort: texts.some((t) => /choose a long rest move instead of a short rest move/i.test(t)),
	};
};

/** `roll` is the d4 result for the moves that roll. */
export const applyRest = (
	character: DaggerheartCharacter,
	moves: { id: MoveId; roll?: number }[],
	{ withParty, armorSlotTotal }: { withParty: boolean; armorSlotTotal: number },
): DHVitals => {
	const v = character.dhVitals as DHVitals;
	const tier = tierForLevel(character.characterProfile.level || 1);
	let hp = v.hp.marked;
	let stress = v.stress.marked;
	// Fewer slots than marks can happen after swapping armor.
	let armor = Math.min(v.armorSlots.marked, armorSlotTotal);
	let hope = v.hope.marked;
	for (const { id, roll = 0 } of moves) {
		if (id === "hp") hp += roll + tier;
		if (id === "stress") stress -= roll + tier;
		if (id === "armor") armor -= roll + tier;
		if (id === "hpAll") hp = v.hp.total;
		if (id === "stressAll") stress = 0;
		if (id === "armorAll") armor = 0;
		if (id === "prepare") hope += withParty ? 2 : 1;
	}
	return {
		...v,
		hp: { ...v.hp, marked: Math.min(v.hp.total, hp) },
		stress: { ...v.stress, marked: Math.max(0, stress) },
		armorSlots: { ...v.armorSlots, marked: Math.max(0, armor) },
		hope: { ...v.hope, marked: Math.min(v.hope.total, hope) },
	};
};
