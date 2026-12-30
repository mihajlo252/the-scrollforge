import DaggerheartClasses from "../daggerheart-config/classes.json";

/** A hero's hit points for a card's HP bar, or null when none are set. */
export const heroHP = (character: Character | DaggerheartCharacter): { cur: number; max: number } | null => {
	let cur: number | undefined;
	let max: number | undefined;
	if (character.gamemode === "dnd") {
		const c = character as Character;
		max = c.stats?.maxHP;
		cur = c.currentHP;
	} else {
		// hp.marked counts HP REMAINING (boxes still filled), not damage. Legacy
		// characters without dhVitals get the class's starting HP.
		const c = character as DaggerheartCharacter;
		const cls = (c.characterProfile?.class ?? "").toUpperCase();
		max =
			c.dhVitals?.hp?.total ??
			(DaggerheartClasses as { name: string; startingHitPoints?: number }[]).find((x) => x.name === cls)?.startingHitPoints;
		cur = c.dhVitals?.hp?.marked;
	}
	return typeof max === "number" && max > 0 ? { cur: cur ?? max, max } : null;
};
