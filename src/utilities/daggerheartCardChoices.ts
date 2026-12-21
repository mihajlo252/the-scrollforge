// One-time choices for domain cards that say "when you choose this card":
// Vitality and Master of the Craft. However the card was gained (level-up,
// creation wizard, Add Card), the Domains screen asks for the choice once,
// bakes the bonuses in, and moves the card to the vault for good.
import { cardChoiceKind, defaultVitals } from "./daggerheart";

export const VITALITY_BENEFITS = [
	{ id: "stress", label: "One Stress slot" },
	{ id: "hp", label: "One Hit Point slot" },
	{ id: "thresholds", label: "+2 to damage thresholds" },
] as const;

const key = (card: DomainCard) => card.name.trim().toLowerCase();
const allCards = (character: DaggerheartCharacter) => [...(character.dhDomainCards?.loadout ?? []), ...(character.dhDomainCards?.vault ?? [])];

/** Owned cards still waiting for their choice. */
export const pendingCardChoices = (character: DaggerheartCharacter): DomainCard[] =>
	allCards(character).filter((c) => cardChoiceKind(c) && !character.dhAdvancements?.cardChoices?.[key(c)]);

/** A resolved card that says to stay in the vault permanently. */
export const isVaultLocked = (character: DaggerheartCharacter, card: DomainCard): boolean =>
	!!cardChoiceKind(card) && !!character.dhAdvancements?.cardChoices?.[key(card)] && /vault permanently/i.test(card.text ?? "");

/** Master of the Craft picks are "<bonus>:<experience index>", e.g. "2:0". */
export const parseCraftPick = (pick: string): { bonus: number; index: number } => {
	const [bonus, index] = pick.split(":").map((n) => parseInt(n));
	return { bonus, index };
};

/** Vitality: two different benefits. Master of the Craft: +2 to two different
 *  Experiences, or +3 to one. */
export const cardChoiceValid = (card: DomainCard, picks: string[], experienceCount: number): boolean => {
	const kind = cardChoiceKind(card);
	if (kind === "vitality") return picks.length === 2 && new Set(picks).size === 2 && picks.every((p) => VITALITY_BENEFITS.some((b) => b.id === p));
	if (kind === "craft") {
		const parsed = picks.map(parseCraftPick);
		if (parsed.some((p) => !(p.index >= 0 && p.index < experienceCount))) return false;
		if (parsed.length === 1) return parsed[0].bonus === 3;
		return parsed.length === 2 && parsed.every((p) => p.bonus === 2) && parsed[0].index !== parsed[1].index;
	}
	return false;
};

/** Pure: the column patch for resolving one card's choice. */
export const applyCardChoice = (character: DaggerheartCharacter, card: DomainCard, picks: string[]): Partial<DaggerheartCharacter> => {
	const vitals: DHVitals = JSON.parse(JSON.stringify(character.dhVitals ?? defaultVitals(character.characterProfile.class, character.characterProfile.level || 1)));
	const experiences = (character.dhExperiences ?? []).map((e) => ({ ...e }));
	if (cardChoiceKind(card) === "vitality") {
		if (picks.includes("hp")) {
			vitals.hp.total += 1;
			vitals.hp.marked += 1; // keep current HP topped up with the new slot
		}
		if (picks.includes("stress")) vitals.stress.total += 1;
		// "thresholds" is applied at display time by featureModifiers.
	} else {
		picks.map(parseCraftPick).forEach(({ bonus, index }) => {
			if (experiences[index]) experiences[index].bonus += bonus;
		});
	}
	const loadout = (character.dhDomainCards?.loadout ?? []).filter((c) => key(c) !== key(card));
	const vault = (character.dhDomainCards?.vault ?? []).filter((c) => key(c) !== key(card));
	const advancements: DHAdvancements = {
		markedTraits: [],
		perLevel: {},
		subclassUnlocked: { specialization: false, mastery: false },
		...character.dhAdvancements,
		cardChoices: { ...character.dhAdvancements?.cardChoices, [key(card)]: picks },
	};
	return {
		dhVitals: vitals,
		dhExperiences: experiences,
		dhDomainCards: { loadout, vault: [...vault, card] },
		dhAdvancements: advancements,
	};
};
