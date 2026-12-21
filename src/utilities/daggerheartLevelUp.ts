import advancementsData from "../daggerheart-config/advancements.json";
import { tierForLevel, defaultTraits, defaultVitals, getClass, getSubclass, grantsDomainCard, featureBonuses, eligibleCards, TRAIT_NAMES } from "./daggerheart";

export interface AdvancementOption {
	id: string;
	label: string;
	description: string;
	icon?: string;
	slots: number;
	cost: number;
}

export interface AdvancementChoice {
	id: string;
	traits?: DHTraitName[];
	experiences?: number[];
	card?: DomainCard | null;
	multiclass?: { class: string; domain: string; subclass?: string };
}

const TABLE = advancementsData as Record<string, AdvancementOption[]>;

export const tierOptions = (tier: number): AdvancementOption[] => TABLE[String(tier)] ?? [];

/** Total times each option id has been chosen across ALL levels so far.
 *  Advancement slots accumulate across tiers, so usage is tracked globally
 *  rather than reset per tier. */
export const cumulativeUsage = (advancements: DHAdvancements | undefined): Record<string, number> => {
	const usage: Record<string, number> = {};
	if (!advancements) return usage;
	Object.values(advancements.perLevel ?? {}).forEach((picks) => {
		(picks ?? []).forEach((p: any) => (usage[p.id] = (usage[p.id] ?? 0) + 1));
	});
	return usage;
};

/** An option's total available slots at a given tier: its per-tier allotment
 *  summed over every tier from 2 up to the current one. Unspent slots from an
 *  earlier tier therefore carry forward — e.g. Hit Point Slot (2 per tier) is
 *  worth 2 at Tier 2, 4 at Tier 3, and 6 at Tier 4 before usage is subtracted. */
export const cumulativeSlots = (optionId: string, tier: number): number => {
	let total = 0;
	for (let t = 2; t <= tier; t++) {
		total += (TABLE[String(t)] ?? []).find((o) => o.id === optionId)?.slots ?? 0;
	}
	return total;
};

/** Total advancement points a set of picks costs within a tier's option table. */
export const picksCost = (options: AdvancementOption[], picks: AdvancementChoice[]): number =>
	picks.reduce((sum, c) => sum + (options.find((o) => o.id === c.id)?.cost ?? 1), 0);

/** The feature on the hero's NEXT subclass card (Specialization, then Mastery)
 *  that grants an extra domain card, e.g. School of Knowledge's "Accomplished".
 *  Undefined when that card grants none. */
const nextSubclassCardGrant = (character: DaggerheartCharacter): string | undefined => {
	const unlocked = character.dhAdvancements?.subclassUnlocked;
	if (unlocked?.mastery) return undefined;
	const subclass = getSubclass(character.characterProfile.subclass);
	const next = unlocked?.specialization ? subclass?.mastery : subclass?.specialization;
	return next?.features.find(grantsDomainCard)?.name;
};

/** Creation wizard: whether these multiclass-domain cards can all come from
 *  the per-level cards of levels `multiclassLevel`..`heroLevel`, each of which
 *  takes one card of up to half that level, rounded up. Matches the highest
 *  cards to the highest caps. */
export const multiclassCardsFit = (cards: DomainCard[], multiclassLevel: number | undefined, heroLevel: number): boolean => {
	if (cards.length === 0) return true;
	if (!multiclassLevel) return false;
	const caps: number[] = [];
	for (let l = heroLevel; l >= multiclassLevel; l--) caps.push(Math.ceil(l / 2));
	const levels = cards.map((c) => c.level).sort((a, b) => b - a);
	return levels.length <= caps.length && levels.every((lvl, i) => lvl <= caps[i]);
};

/** Whether a multiclass foundation card hands out a domain card (e.g. School of
 *  Knowledge's "Prepared"), which the player then picks inside that option. */
export const multiclassGrantsCard = (subclass?: string): boolean =>
	!!getSubclass(subclass)?.foundation.features.some(grantsDomainCard);

/** Add the slot and Evasion grants written on a multiclass's class features
 *  and foundation card, as the hero's own were added at creation. */
const addMulticlassBonuses = (vitals: DHVitals, mc: { class: string; subclass?: string }) => {
	const bonus = featureBonuses([...(getClass(mc.class)?.classFeatures ?? []), ...(getSubclass(mc.subclass)?.foundation.features ?? [])]);
	vitals.hp.total += bonus.hp;
	vitals.hp.marked += bonus.hp;
	vitals.stress.total += bonus.stress;
	vitals.evasion += bonus.evasion;
};

/** For heroes who multiclassed before the foundation card was asked for:
 *  record the one they took and add its bonuses. A card it grants is added by
 *  hand on the Domains screen. */
export const recordMulticlassFoundation = (character: DaggerheartCharacter, subclass: string): Partial<DaggerheartCharacter> => {
	const mc = character.dhAdvancements?.multiclass;
	if (!mc || mc.subclass || !character.dhAdvancements) return {};
	const vitals: DHVitals = JSON.parse(JSON.stringify(character.dhVitals ?? defaultVitals(character.characterProfile.class, character.characterProfile.level || 1)));
	addMulticlassBonuses(vitals, { class: mc.class, subclass });
	return { dhVitals: vitals, dhAdvancements: { ...character.dhAdvancements, multiclass: { ...mc, subclass } } };
};

/** Whether a single pick has all the sub-choices it needs. A chosen card must
 *  still be eligible: in the creation wizard the hero can change after it was
 *  picked. */
export const choiceIsValid = (c: AdvancementChoice, ctx: AdvancementContext): boolean => {
	const experienceCount = ctx.experiences.length;
	const cardOk = ctx.browseable.some((b) => b.name === c.card?.name);
	switch (c.id) {
		case "trait":
			return (c.traits?.length ?? 0) === 2;
		case "experience":
			return (c.experiences?.length ?? 0) === Math.min(2, experienceCount) && experienceCount > 0;
		case "domain":
			return cardOk;
		case "subclass":
			// No card to pick, or none left to pick from.
			return !ctx.subclassCardGrant || ctx.browseable.length === 0 || cardOk;
		case "multiclass": {
			const mc = c.multiclass;
			if (!mc?.class || !mc.domain || !mc.subclass) return false;
			if (!multiclassGrantsCard(mc.subclass)) return true;
			const pool = ctx.multiclassPool(mc.domain);
			return pool.length === 0 || pool.some((b) => b.name === c.card?.name);
		}
		default:
			return true;
	}
};

export interface AdvancementContext {
	newLevel: number;
	tier: number;
	enteredTier: boolean;
	options: AdvancementOption[];
	usage: Record<string, number>;
	availableTraits: DHTraitName[];
	experiences: DHExperience[];
	browseable: DomainCard[];
	/** Name of the feature that makes the next subclass card also grant a domain card. */
	subclassCardGrant?: string;
	/** Cards a multiclass foundation's grant can take: `browseable` plus the
	 *  chosen multiclass domain's cards up to half the new level, rounded up. */
	multiclassPool: (domain: string) => DomainCard[];
}

/** Everything the advancement picker needs to advance `character` one level. */
export const advancementContext = (character: DaggerheartCharacter, catalog: DomainCard[]): AdvancementContext => {
	const level = character.characterProfile.level || 1;
	const newLevel = level + 1;
	const tier = tierForLevel(newLevel);
	const enteredTier = tier > tierForLevel(level);
	// Entering a tier clears marked traits, so every trait is up for grabs again.
	const marked = enteredTier ? [] : character.dhAdvancements?.markedTraits ?? [];
	// Once Mastery is unlocked (which requires Specialization first), there's no
	// further subclass card to take, so drop that advancement option.
	const mastered = character.dhAdvancements?.subclassUnlocked?.mastery ?? false;
	const usage = cumulativeUsage(character.dhAdvancements);
	const browseable = eligibleCards(character, catalog, newLevel);
	// Multiclassing and "Upgraded Subclass Card" cross each other out within a
	// tier, and multiclassing also uses up one subclass upgrade for good (the
	// rules have you cross out an unused one) and can be taken only once.
	const multiclassed = !!character.dhAdvancements?.multiclass?.class;
	const takenThisTier = (id: string) =>
		Object.entries(character.dhAdvancements?.perLevel ?? {}).some(
			([lvl, picks]) => tierForLevel(parseInt(lvl)) === tier && (picks ?? []).some((p) => p.id === id),
		);
	const slotsFor = (id: string): number => {
		const slots = cumulativeSlots(id, tier);
		const used = usage[id] ?? 0;
		if (id === "subclass") return takenThisTier("multiclass") ? used : slots - (multiclassed ? 1 : 0);
		if (id === "multiclass") return multiclassed || takenThisTier("subclass") ? used : Math.min(slots, used + 1);
		return slots;
	};
	return {
		newLevel,
		tier,
		enteredTier,
		// Each option's slots accumulate across tiers (unspent ones carry forward),
		// so its effective cap here is the summed allotment up to the current tier.
		options: tierOptions(tier)
			.filter((o) => o.id !== "subclass" || !mastered)
			.map((o) => ({ ...o, slots: slotsFor(o.id) })),
		usage,
		availableTraits: TRAIT_NAMES.filter((t) => !marked.includes(t)),
		experiences: character.dhExperiences ?? [],
		browseable,
		subclassCardGrant: nextSubclassCardGrant(character),
		multiclassPool: (domain) =>
			eligibleCards({ ...character, dhAdvancements: { ...character.dhAdvancements!, multiclass: { class: "-", domain } } }, catalog, newLevel),
	};
};

/** Fold commitLevelUp over every level up to `targetLevel`, applying that
 *  level's picks — used by higher-level character creation so a forged hero
 *  gets exactly what leveling up would have granted. */
export const applyLevelUps = (
	base: DaggerheartCharacter,
	targetLevel: number,
	picksPerLevel: Record<number, AdvancementChoice[]>,
): DaggerheartCharacter => {
	let char = base;
	for (let lvl = (base.characterProfile.level || 1) + 1; lvl <= targetLevel; lvl++) {
		const { patch } = commitLevelUp(char, picksPerLevel[lvl] ?? []);
		char = { ...char, ...patch };
	}
	return char;
};

export interface LevelUpResult {
	patch: Partial<DaggerheartCharacter>;
	newLevel: number;
	enteredTier: boolean;
}

/** Pure: produce the column patch for advancing one level with the given picks.
 *  `newCard` is the domain card every level-up grants on top of the two
 *  advancement points — omitted at creation, where the wizard's Domain Cards
 *  step already hands out one card per level. */
export const commitLevelUp = (character: DaggerheartCharacter, picks: AdvancementChoice[], newCard?: DomainCard | null): LevelUpResult => {
	const level = character.characterProfile.level || 1;
	const newLevel = level + 1;
	const prevTier = tierForLevel(level);
	const tier = tierForLevel(newLevel);
	const enteredTier = tier > prevTier;

	const traits: DHTraits = { ...(character.dhTraits ?? defaultTraits()) };
	const vitals: DHVitals = JSON.parse(JSON.stringify(character.dhVitals ?? defaultVitals(character.characterProfile.class, newLevel)));
	const experiences: DHExperience[] = (character.dhExperiences ?? []).map((e) => ({ ...e }));
	const domainCards: DHDomainCards = {
		loadout: [...(character.dhDomainCards?.loadout ?? [])],
		vault: [...(character.dhDomainCards?.vault ?? [])],
	};
	const advancements: DHAdvancements = {
		markedTraits: [...(character.dhAdvancements?.markedTraits ?? [])],
		perLevel: { ...(character.dhAdvancements?.perLevel ?? {}) },
		subclassUnlocked: { ...(character.dhAdvancements?.subclassUnlocked ?? { specialization: false, mastery: false }) },
		multiclass: character.dhAdvancements?.multiclass,
	};

	// New cards go to the loadout until it's full (5), then the vault.
	const addCard = (card: DomainCard) => (domainCards.loadout.length < 5 ? domainCards.loadout : domainCards.vault).push(card);

	// Automatic: damage thresholds rise by 1 each level.
	vitals.hp.major += 1;
	vitals.hp.severe += 1;

	// Tier-entry benefits (levels 2, 5, 8): +1 Proficiency, a new Experience, clear marked traits.
	if (enteredTier) {
		vitals.proficiency += 1;
		experiences.push({ name: "New Experience", bonus: 2 });
		advancements.markedTraits = [];
	}

	picks.forEach((pick) => {
		switch (pick.id) {
			case "trait":
				(pick.traits ?? []).forEach((t) => {
					traits[t] = (traits[t] ?? 0) + 1;
					advancements.markedTraits.push(t);
				});
				break;
			case "hp":
				vitals.hp.total += 1;
					vitals.hp.marked += 1; // keep current HP topped up with the new slot
				break;
			case "stress":
				vitals.stress.total += 1;
				break;
			case "evasion":
				vitals.evasion += 1;
				break;
			case "experience":
				(pick.experiences ?? []).forEach((i) => {
					if (experiences[i]) experiences[i].bonus += 1;
				});
				break;
			case "domain":
				if (pick.card) addCard(pick.card);
				break;
			case "proficiency":
				vitals.proficiency += 1;
				break;
			case "subclass":
				// Subclass cards are sequential: grant the next one you don't have
				// yet — Specialization first, then Mastery. A skipped Specialization
				// is therefore picked up here in a later tier before Mastery.
				if (!advancements.subclassUnlocked.specialization) advancements.subclassUnlocked.specialization = true;
				else advancements.subclassUnlocked.mastery = true;
				// Checked against the hero, not just the pick, so a card left over
				// from another subclass in the creation wizard is never granted.
				if (pick.card && nextSubclassCardGrant(character)) addCard(pick.card);
				break;
			case "multiclass": {
				if (!pick.multiclass) break;
				advancements.multiclass = pick.multiclass;
				// The other class's feature and foundation card can grant slots,
				// Evasion or a card, just like the hero's own did at creation.
				addMulticlassBonuses(vitals, pick.multiclass);
				if (pick.card && multiclassGrantsCard(pick.multiclass.subclass)) addCard(pick.card);
				break;
			}
		}
	});

	if (newCard) addCard(newCard);

	advancements.perLevel[String(newLevel)] = [
		...picks.map((p) => ({
			id: p.id,
			label: tierOptions(tier).find((o) => o.id === p.id)?.label ?? p.id,
		})),
		// Record the granted card in the history; "card" is not an advancement
		// option id, so it never counts against tier slot usage.
		...(newCard ? [{ id: "card", label: `Domain Card: ${newCard.name}` }] : []),
	];

	return {
		newLevel,
		enteredTier,
		patch: {
			characterProfile: { ...character.characterProfile, level: newLevel },
			dhTraits: traits,
			dhVitals: vitals,
			dhExperiences: experiences,
			dhDomainCards: domainCards,
			dhAdvancements: advancements,
		},
	};
};
