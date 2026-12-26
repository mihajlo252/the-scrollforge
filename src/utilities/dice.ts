import DiceBox from "@3d-dice/dice-box";

/* The app's 3D dice, shared by the Roll popup and by tapping things on a sheet.
 * They render into the full-screen #dice-box overlay in index.html. */

export interface Dice {
	sides: number;
	qty: number;
	/** Hex colour, to tell dice apart in one throw. */
	color?: string;
}

const SETTLE_LIMIT_MS = 8000;
/** Null until the dice are first wanted: starting them is heavy enough to hold up
 *  the animation of a sheet that is opening. */
let started: { diceBox: any; ready: Promise<boolean> } | null = null;
const start = () => {
	if (started) return started;
	const diceBox = new DiceBox({ container: "#dice-box", assetPath: `${import.meta.env.BASE_URL}assets/` });
	const ready = diceBox.init().then(
		() => true,
		() => false,
	);
	return (started = { diceBox, ready });
};

/** Call when a roll is likely to come soon, so it doesn't have to wait. Holds off
 *  for a moment, to let whatever is animating finish. */
export const prepareDice = () => {
	if (!started) setTimeout(start, 400);
};

const wait = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

const rollPlainly = (dice: Dice[]) => dice.map((d) => Array.from({ length: d.qty }, () => 1 + Math.floor(Math.random() * d.sides)));

/** Throws the dice and resolves with every result, one list per entry. Falls
 *  back to a plain random roll where 3D dice can't run or motion is unwanted. */
export const throwDice = async (dice: Dice[]): Promise<number[][]> => {
	const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	if (still) return rollPlainly(dice);
	const { diceBox, ready } = start();
	if (!(await Promise.race([ready, wait(2500, false)]))) return rollPlainly(dice);

	const overlay = document.getElementById("dice-box");
	overlay?.classList.add("rolling");
	return new Promise((resolve) => {
		let done = false;
		const finish = (result: number[][]) => {
			if (done) return;
			done = true;
			window.clearTimeout(limit);
			// Fade the overlay out, then clear the settled dice once it's invisible.
			overlay?.classList.remove("rolling");
			setTimeout(() => {
				if (!overlay?.classList.contains("rolling")) diceBox.clear();
			}, 500);
			resolve(result);
		};
		const limit = window.setTimeout(() => finish(rollPlainly(dice)), SETTLE_LIMIT_MS);
		diceBox.onRollComplete = (groups: { rolls: { value: number }[] }[]) => finish(groups.map((g) => g.rolls.map((r) => r.value)));
		try {
			diceBox.roll(dice.map((d) => (d.color ? { qty: d.qty, sides: d.sides, themeColor: d.color } : `${d.qty}d${d.sides}`)));
		} catch (err) {
			console.error(err);
			finish(rollPlainly(dice));
		}
	});
};
