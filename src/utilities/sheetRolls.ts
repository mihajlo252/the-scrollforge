import { create } from "zustand";
import { signed, type DiceRoll } from "./diceNotation";
import { throwDice, type Dice } from "./dice";

/* Rolls made by tapping something on a sheet, with the Roll switch on. The
 * latest one is shown by <RollDock />. Neither is saved. */

export interface SheetRoll {
	/** The character it belongs to, so it never shows on another one's sheet. */
	id: string;
	name: string;
	detail: string;
	total: number | null; // null while the dice are still rolling
}

export const useSheetRoll = create<{ last: SheetRoll | null }>(() => ({ last: null }));

/** Whether taps on the sheet roll. When off, they edit it instead. */
export const useRollMode = create<{ on: boolean }>(() => ({ on: false }));

const show = (last: SheetRoll) => useSheetRoll.setState({ last });

/** Throws the dice for a named roll. Null if another roll is still going. */
const start = async (id: string, name: string, dice: Dice[]) => {
	if (useSheetRoll.getState().last?.total === null) return null;
	show({ id, name, detail: "Rolling…", total: null });
	return throwDice(dice);
};

const withMod = (parts: string[], mod: number) => [...parts, ...(mod ? [signed(mod)] : [])].join(", ");
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export const rollD20 = async (id: string, name: string, mod: number) => {
	const result = await start(id, name, [{ sides: 20, qty: 1 }]);
	if (!result) return;
	const d20 = result[0][0];
	const special = d20 === 20 ? " (natural 20)" : d20 === 1 ? " (natural 1)" : "";
	show({ id, name, detail: withMod([`d20: ${d20}${special}`], mod), total: d20 + mod });
};

export const rollDamage = async (id: string, name: string, { dice, mod }: DiceRoll) => {
	const result = await start(id, name, dice);
	if (!result) return;
	const parts = dice.map((d, i) => `${d.qty > 1 ? d.qty : ""}d${d.sides}: ${result[i].join(" + ")}`);
	show({ id, name, detail: withMod(parts, mod), total: Math.max(0, sum(result.flat()) + mod) });
};

export type DualityOutcome = "hope" | "fear" | "critical";

export const dualityOutcome = (hope: number, fear: number): DualityOutcome => (hope === fear ? "critical" : hope > fear ? "hope" : "fear");

const DUALITY_LABEL: Record<DualityOutcome, string> = { hope: "with Hope", fear: "with Fear", critical: "critical success" };

/** Daggerheart's Hope and Fear dice. Resolves with the outcome, for the sheet. */
export const rollDuality = async (id: string, name: string, mod: number): Promise<DualityOutcome | null> => {
	const result = await start(id, name, [
		{ sides: 12, qty: 1, color: "#c9a24a" },
		{ sides: 12, qty: 1, color: "#4d428a" },
	]);
	if (!result) return null;
	const [[hope], [fear]] = result;
	const outcome = dualityOutcome(hope, fear);
	show({ id, name: `${name}, ${DUALITY_LABEL[outcome]}`, detail: withMod([`Hope ${hope}`, `Fear ${fear}`], mod), total: hope + fear + mod });
	return outcome;
};
