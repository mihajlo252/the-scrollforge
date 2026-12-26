/* Reads the free text players type for attacks ("+6", "1d8+3 slashing"). */

export interface DiceRoll {
	dice: { sides: number; qty: number }[];
	mod: number;
}

const tidy = (text?: string) => (text ?? "").replace(/[−–]/g, "-");

export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);

/** The bonus in "+6" or "6 to hit". Null when there's none, e.g. "DC 15". */
export const parseBonus = (text?: string): number | null => {
	const s = tidy(text);
	if (/\bdc\b/i.test(s)) return null;
	const m = s.match(/([+-]?)\s*(\d+)(?!\d*\s*d\d)/i);
	return m ? parseInt(m[2]) * (m[1] === "-" ? -1 : 1) : null;
};

/** Dice and flat bonus in "2d6 + 1d4 + 3 fire". Null when it has no dice. */
export const parseDamage = (text?: string): DiceRoll | null => {
	const dice: DiceRoll["dice"] = [];
	const rest = tidy(text).replace(/(\d*)\s*d\s*(\d+)/gi, (_, qty, sides) => {
		if (parseInt(sides) > 0 && qty !== "0") dice.push({ qty: Math.min(parseInt(qty) || 1, 40), sides: parseInt(sides) });
		return " ";
	});
	if (!dice.length) return null;
	const mod = [...rest.matchAll(/([+-])\s*(\d+)/g)].reduce((n, m) => n + parseInt(m[2]) * (m[1] === "-" ? -1 : 1), 0);
	return { dice, mod };
};
