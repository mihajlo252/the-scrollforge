// Daggerheart config-derivation + rules helpers.
// Most "identity" data (domains, starting Evasion/HP, class/subclass/ancestry/
// community features, Hope feature, spellcast trait) is DERIVED from the config
// JSONs keyed by what `characterProfile` already stores — only mutable
// per-character state lives in the dh* columns.

import classesData from "../daggerheart-config/classes.json";
import subclassesData from "../daggerheart-config/subclasses.json";
import ancestriesData from "../daggerheart-config/ancestries.json";
import communitiesData from "../daggerheart-config/communities.json";
import weaponsData from "../daggerheart-config/weapons.json";
import armorsData from "../daggerheart-config/armors.json";

export type DescBlock = { paragraph?: string; list?: string[] };
export type Feature = { name: string; description: DescBlock[]; modifiers?: FeatureModifiers };

/** An always-on stat bonus declared on a heritage/subclass feature. A number is
 *  a flat bonus; "proficiency" scales with the character's live Proficiency
 *  (e.g. Galapa's Shell). Slot/card grants are NOT expressed here — those bake
 *  into totals at creation via `creationBonuses`. */
export type StatModifier = number | "proficiency";
export interface FeatureModifiers {
	/** Applies to BOTH damage thresholds (Major and Severe). */
	thresholds?: StatModifier;
	majorThreshold?: StatModifier;
	severeThreshold?: StatModifier;
	evasion?: StatModifier;
}

type ClassConfig = {
	id: string;
	name: string;
	description: DescBlock[];
	domains: string[];
	startingEvasion: number;
	startingHitPoints: number;
	classItems: string[];
	hopeFeature: Feature;
	classFeatures: Feature[];
};

type SubclassConfig = {
	id: string;
	name: string;
	class: string;
	domains: string[];
	spellcastTrait?: string;
	foundation: { features: Feature[] };
	specialization: { features: Feature[] };
	mastery: { features: Feature[] };
};

type AncestryConfig = { id: string; name: string; description: DescBlock[]; features: Feature[] };
type CommunityConfig = { id: string; name: string; description: DescBlock[]; personalities?: string[]; features: Feature[] };

const CLASSES = classesData as unknown as ClassConfig[];
const SUBCLASSES = subclassesData as unknown as SubclassConfig[];
const ANCESTRIES = ancestriesData as unknown as AncestryConfig[];
const COMMUNITIES = communitiesData as unknown as CommunityConfig[];

const eq = (a?: string, b?: string) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

export const getClass = (name?: string): ClassConfig | undefined => CLASSES.find((c) => eq(c.name, name));
export const getSubclass = (name?: string): SubclassConfig | undefined => SUBCLASSES.find((s) => eq(s.name, name));
export const getAncestry = (name?: string): AncestryConfig | undefined => ANCESTRIES.find((a) => eq(a.name, name));
export const getCommunity = (name?: string): CommunityConfig | undefined => COMMUNITIES.find((c) => eq(c.name, name));

export const allClasses = () => CLASSES;
export const allAncestries = () => ANCESTRIES;
export const allCommunities = () => COMMUNITIES;
export const subclassesForClass = (className?: string) => SUBCLASSES.filter((s) => eq(s.class, className));

/** Flatten a config description array to plain text (paragraphs joined, list items prefixed). */
export const flattenDescription = (desc?: DescBlock[]): string => {
	if (!desc) return "";
	return desc
		.map((b) => {
			if (b.paragraph) return b.paragraph;
			if (b.list) return b.list.map((li) => `• ${li}`).join("\n");
			return "";
		})
		.filter(Boolean)
		.join("\n\n");
};

/** Domains a character has access to (from their class). */
export const getDomains = (className?: string): string[] => getClass(className)?.domains ?? [];

/** Spellcast trait from the subclass (martial subclasses return undefined). */
export const getSpellcastTrait = (subclassName?: string): string | undefined => getSubclass(subclassName)?.spellcastTrait;

/** The class, domain and foundation subclass a hero took by multiclassing. */
export const multiclassOf = (character: DaggerheartCharacter) => {
	const mc = character.dhAdvancements?.multiclass;
	if (!mc?.class) return undefined;
	return { ...mc, cls: getClass(mc.class), subclass: getSubclass(mc.subclass) };
};

/** Spellcast traits the hero can roll with: their subclass's, plus a multiclass
 *  foundation's when it names another one (the player picks per roll). */
export const spellcastTraits = (character: DaggerheartCharacter): string[] => {
	const traits = [getSpellcastTrait(character.characterProfile.subclass), multiclassOf(character)?.subclass?.spellcastTrait];
	return traits.filter((t, i): t is string => !!t && traits.findIndex((x) => eq(x, t)) === i);
};

/** Every domain the hero can take cards from: their class's two, plus a multiclass domain. */
export const heroDomains = (character: DaggerheartCharacter): string[] => {
	const own = getDomains(character.characterProfile.class);
	const mc = character.dhAdvancements?.multiclass?.domain;
	return mc && !own.some((d) => eq(d, mc)) ? [...own, mc] : own;
};

/** Domain cards whose "when you choose this card" effect needs a one-time
 *  choice: Vitality (two of Stress slot / Hit Point slot / +2 thresholds) and
 *  Master of the Craft (+2 to two Experiences or +3 to one). Matched on the
 *  card text, so copies saved on older characters work too. */
export type CardChoiceKind = "vitality" | "craft";
export const cardChoiceKind = (card: DomainCard): CardChoiceKind | undefined => {
	if (/permanently gain two of the following benefits/i.test(card.text ?? "")) return "vitality";
	if (/permanent \+2 bonus to two of your experiences/i.test(card.text ?? "")) return "craft";
	return undefined;
};

/** Domain cards the hero may take at `level`, minus those they already own:
 *  their class's domains up to `level`, and a multiclass domain only up to half
 *  of it, rounded up (the multiclassing rule). */
export const eligibleCards = (character: DaggerheartCharacter, catalog: DomainCard[], level: number): DomainCard[] => {
	const own = getDomains(character.characterProfile.class);
	const mc = character.dhAdvancements?.multiclass?.domain;
	const owned = new Set([...(character.dhDomainCards?.loadout ?? []), ...(character.dhDomainCards?.vault ?? [])].map((c) => c.name.toLowerCase()));
	return catalog.filter((c) => {
		if (owned.has(c.name.toLowerCase())) return false;
		if (own.some((d) => eq(d, c.domain))) return c.level <= level;
		return !!mc && eq(mc, c.domain) && c.level <= Math.ceil(level / 2);
	});
};

/** Daggerheart tiers: lvl 1 = T1, 2-4 = T2, 5-7 = T3, 8-10 = T4. */
export const tierForLevel = (level: number): number => {
	if (level >= 8) return 4;
	if (level >= 5) return 3;
	if (level >= 2) return 2;
	return 1;
};

export const TRAIT_NAMES: DHTraitName[] = ["Agility", "Strength", "Finesse", "Instinct", "Presence", "Knowledge"];

/** Domain color map (the 9 Daggerheart domains), aligned to the app palette. */
const DH_DOMAIN_COLORS: Record<string, string> = {
	ARCANA: "#9b7fd0",
	BLADE: "#c6584f",
	BONE: "#b9ad94",
	CODEX: "#6f9fd8",
	GRACE: "#d6849b",
	MIDNIGHT: "#5b6ba8",
	SAGE: "#7faa6b",
	SPLENDOR: "#d8b65a",
	VALOR: "#d89a5a",
};

export const domainColor = (domain?: string): string => DH_DOMAIN_COLORS[(domain ?? "").toUpperCase()] ?? "var(--rule)";

export const defaultTraits = (): DHTraits => ({ Agility: 0, Strength: 0, Finesse: 0, Instinct: 0, Presence: 0, Knowledge: 0 });

export interface CreationBonuses {
	hp: number;
	stress: number;
	evasion: number;
	domainCards: number;
}

/** Whether a feature hands out an extra domain card (School of Knowledge). */
export const grantsDomainCard = (feature: Feature): boolean => /additional domain card/i.test(flattenDescription(feature.description));

/** Flat creation-time grants parsed from the feature text of the hero's
 *  ancestry, community, class, and subclass FOUNDATION (the only subclass tier
 *  active at creation) — e.g. Human's extra Stress slot, Giant's extra Hit
 *  Point slot, Simiah's permanent +1 Evasion, School of Knowledge's extra
 *  domain card. Parsing the config text keeps homebrew entries working. */
export const creationBonuses = (identity: { class?: string; subclass?: string; ancestry?: string; community?: string }): CreationBonuses =>
	featureBonuses([
		...(getAncestry(identity.ancestry)?.features ?? []),
		...(getCommunity(identity.community)?.features ?? []),
		...(getClass(identity.class)?.classFeatures ?? []),
		...(getSubclass(identity.subclass)?.foundation?.features ?? []),
	]);

/** A heritage feature that adds a permanent +1 to one chosen Experience at
 *  creation (Clank's "Purposeful Design"). */
export const experienceBoostFeature = (identity: { ancestry?: string; community?: string }): Feature | undefined =>
	[...(getAncestry(identity.ancestry)?.features ?? []), ...(getCommunity(identity.community)?.features ?? [])].find((f) =>
		/choose one of your experiences[^.]*\.?[^.]*permanent \+1 bonus to it/i.test(flattenDescription(f.description)),
	);

/** The slot, Evasion and card grants written in a set of features' text. Also
 *  used when multiclassing adds another class's feature and foundation card. */
export const featureBonuses = (features: Feature[]): CreationBonuses => {
	const bonuses: CreationBonuses = { hp: 0, stress: 0, evasion: 0, domainCards: 0 };
	features.forEach((f) => {
		const text = flattenDescription(f.description);
		if (/additional hit point slot/i.test(text)) bonuses.hp += 1;
		if (/additional stress slot/i.test(text)) bonuses.stress += 1;
		if (/permanent \+1 bonus to your evasion/i.test(text)) bonuses.evasion += 1;
		if (grantsDomainCard(f)) bonuses.domainCards += 1;
	});
	return bonuses;
};

/** Group domain cards by level (ascending), each group's cards sorted by name.
 *  Used everywhere cards are listed so they're always organised by level. */
export const groupCardsByLevel = (cards: DomainCard[]): [number, DomainCard[]][] => {
	const map = new Map<number, DomainCard[]>();
	cards.forEach((c) => {
		const lvl = c.level ?? 1;
		if (!map.has(lvl)) map.set(lvl, []);
		map.get(lvl)!.push(c);
	});
	return [...map.entries()]
		.sort((a, b) => a[0] - b[0])
		.map(([lvl, list]) => [lvl, list.sort((x, y) => x.name.localeCompare(y.name))] as [number, DomainCard[]]);
};

// ── Weapon & armor catalogs (from weapons.json / armors.json) ──────────────
export type ConfigFeature = { name: string; description: DescBlock[] };
export type ConfigWeapon = {
	id: string;
	name: string;
	type: string; // PRIMARY_PHYSICAL | PRIMARY_MAGIC | SECONDARY
	tier: number;
	trait: string;
	range: string;
	damage: { dice: string; modifier?: number; type: string };
	burden: string;
	features?: ConfigFeature[];
};
export type ConfigArmor = {
	id: string;
	name: string;
	tier: number;
	baseMajorThreshold: number;
	baseSevereThreshold: number;
	baseScore: number;
	features?: ConfigFeature[];
};

const WEAPONS = weaponsData as unknown as ConfigWeapon[];
const ARMORS = armorsData as unknown as ConfigArmor[];

export const allArmors = () => ARMORS;
export const primaryWeapons = () => WEAPONS.filter((w) => w.type.startsWith("PRIMARY"));
export const secondaryWeapons = () => WEAPONS.filter((w) => w.type === "SECONDARY");
export const weaponById = (id?: string) => WEAPONS.find((w) => w.id === id);
export const armorById = (id?: string) => ARMORS.find((a) => a.id === id);

/** "VERY_CLOSE" → "Very Close", "AGILITY" → "Agility". */
export const titleWords = (s?: string): string =>
	(s ?? "")
		.split("_")
		.map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ""))
		.join(" ")
		.trim();

export const formatWeaponDamage = (w: ConfigWeapon): string =>
	`${(w.damage?.dice ?? "").toLowerCase()}${w.damage?.modifier ? `+${w.damage.modifier}` : ""}`;

const flattenFeatures = (features?: ConfigFeature[]): string =>
	(features ?? []).map((f) => `${f.name}: ${flattenDescription(f.description)}`).join("\n");

/** Map a catalog weapon to the character-sheet weapon shape. */
export const weaponToDH = (w: ConfigWeapon): DHWeapon => ({
	name: w.name,
	trait: titleWords(w.trait),
	range: titleWords(w.range),
	damage: formatWeaponDamage(w),
	dtype: (w.damage?.type ?? "").toUpperCase() === "MAGICAL" ? "mag" : "phy",
	burden: w.burden === "TWO_HANDED" ? "Two-Handed" : "One-Handed",
	feature: flattenFeatures(w.features),
});

/** Map a catalog armor to the character-sheet armor shape. */
export const armorToDH = (a: ConfigArmor): DHArmor => ({
	name: a.name,
	score: a.baseScore,
	thresholds: { major: a.baseMajorThreshold, severe: a.baseSevereThreshold },
	feature: flattenFeatures(a.features),
});

// ── Gear stat modifiers (parsed from equipped items' feature text) ─────────
export interface GearModifiers {
	traits: Partial<DHTraits>;
	evasion: number;
	armorScore: number;
	thresholds: { major: number; severe: number };
}

const emptyGearMods = (): GearModifiers => ({ traits: {}, evasion: 0, armorScore: 0, thresholds: { major: 0, severe: 0 } });

/** Flat "±N to <stat>" clauses in gear feature text. Longest alternatives
 *  first so "all character traits and Evasion" isn't eaten by "Evasion".
 *  Conditional wordings ("by +2 until…", "bonus to your Evasion equal to…")
 *  don't fit this shape, so they stay display-only text. */
const GEAR_MOD_RE =
	/([+-]\d+)\s+to\s+(all character traits and evasion|armor score|major damage threshold|severe damage threshold|evasion|agility|strength|finesse|instinct|presence|knowledge)/gi;

/** Parse one item's feature text into flat stat modifiers (e.g. Full Plate's
 *  "-2 to Evasion; -1 to Agility"). Reading the string stored on the character
 *  (not the config) keeps homebrew gear and already-equipped items working. */
export const parseGearFeature = (feature?: string): GearModifiers => {
	const mods = emptyGearMods();
	for (const m of (feature ?? "").matchAll(GEAR_MOD_RE)) {
		const n = parseInt(m[1]);
		const stat = m[2].toLowerCase();
		if (stat === "evasion") mods.evasion += n;
		else if (stat === "armor score") mods.armorScore += n;
		else if (stat === "major damage threshold") mods.thresholds.major += n;
		else if (stat === "severe damage threshold") mods.thresholds.severe += n;
		else if (stat === "all character traits and evasion") {
			mods.evasion += n;
			TRAIT_NAMES.forEach((t) => (mods.traits[t] = (mods.traits[t] ?? 0) + n));
		} else {
			const trait = TRAIT_NAMES.find((t) => t.toLowerCase() === stat);
			if (trait) mods.traits[trait] = (mods.traits[trait] ?? 0) + n;
		}
	}
	return mods;
};

/** Combined modifiers from everything equipped (both weapons + armor).
 *  Applied at DISPLAY time on top of the stored base stats — never written
 *  back, so equipping/unequipping can't drift the stored values. */
export const gearModifiers = (weapons?: DHWeapons, armor?: DHArmor | null): GearModifiers => {
	const mods = emptyGearMods();
	[weapons?.primary?.feature, weapons?.secondary?.feature, armor?.feature].forEach((feature) => {
		const m = parseGearFeature(feature);
		mods.evasion += m.evasion;
		mods.armorScore += m.armorScore;
		mods.thresholds.major += m.thresholds.major;
		mods.thresholds.severe += m.thresholds.severe;
		(Object.entries(m.traits) as [DHTraitName, number][]).forEach(([t, n]) => (mods.traits[t] = (mods.traits[t] ?? 0) + n));
	});
	return mods;
};

/** Which subclass tiers are active for this character. Foundation is granted at
 *  creation; Specialization and Mastery are unlocked ONLY by taking the
 *  "Upgraded Subclass Card" advancement (offered at tiers 3 and 4) — reaching
 *  level 5/8 does not grant them automatically, so a player who spends their
 *  advancements elsewhere doesn't get the tier's features or their bonuses. */
export const subclassTiersActive = (character: DaggerheartCharacter): { foundation: boolean; specialization: boolean; mastery: boolean } => {
	const unlocked = character.dhAdvancements?.subclassUnlocked ?? { specialization: false, mastery: false };
	return {
		foundation: true,
		specialization: unlocked.specialization,
		mastery: unlocked.mastery,
	};
};

const resolveMod = (m: StatModifier | undefined, proficiency: number): number =>
	m === undefined ? 0 : m === "proficiency" ? proficiency : m;

/** Always-on stat bonuses from heritage, active subclass and multiclass
 *  features (Galapa's Shell, Stalwart's threshold trio, etc., declared via each
 *  feature's `modifiers` key), loadout domain cards (Fortified Armor, Armorer,
 *  Bare Bones) and Vitality's threshold pick. Applied at DISPLAY time on top of
 *  the stored base stats — like `gearModifiers`, never written back. Only
 *  thresholds, Evasion and Armor Score are handled here; slot/card grants bake
 *  into totals instead (see `featureBonuses`), so nothing is double-counted. */
export const featureModifiers = (character: DaggerheartCharacter): GearModifiers => {
	const mods = emptyGearMods();
	const profile = character.characterProfile;
	const proficiency = character.dhVitals?.proficiency ?? 1;
	const sub = getSubclass(profile?.subclass);
	const tiers = subclassTiersActive(character);

	const features: Feature[] = [
		...(getAncestry(profile?.ancestry)?.features ?? []),
		...(getCommunity(profile?.community)?.features ?? []),
		...(getClass(profile?.class)?.classFeatures ?? []),
		...(tiers.foundation ? sub?.foundation?.features ?? [] : []),
		...(tiers.specialization ? sub?.specialization?.features ?? [] : []),
		...(tiers.mastery ? sub?.mastery?.features ?? [] : []),
		// Multiclassing adds the other class's feature and one foundation card.
		...(multiclassOf(character)?.cls?.classFeatures ?? []),
		...(multiclassOf(character)?.subclass?.foundation?.features ?? []),
	];

	features.forEach((f) => {
		const m = f.modifiers;
		if (!m) return;
		const both = resolveMod(m.thresholds, proficiency);
		mods.thresholds.major += both + resolveMod(m.majorThreshold, proficiency);
		mods.thresholds.severe += both + resolveMod(m.severeThreshold, proficiency);
		mods.evasion += resolveMod(m.evasion, proficiency);
	});
	// Always-on domain cards, while in the loadout (vault cards are inactive).
	const armored = !!character.dhArmor && (!!character.dhArmor.name?.trim() || (character.dhArmor.score ?? 0) > 0);
	const tier = tierForLevel(profile?.level || 1);
	(character.dhDomainCards?.loadout ?? []).forEach((card) => {
		const text = card.text ?? "";
		const withArmor = (stat: string) => text.match(new RegExp(`while you(?:'re| are) wearing armor, gain a \\+(\\d+) bonus to your ${stat}`, "i"));
		const thresholds = withArmor("damage thresholds"); // Fortified Armor
		const score = withArmor("armor score"); // Armorer
		if (armored && thresholds) {
			mods.thresholds.major += parseInt(thresholds[1]);
			mods.thresholds.severe += parseInt(thresholds[1]);
		}
		if (armored && score) mods.armorScore += parseInt(score[1]);
		// Bare Bones: unarmored, Armor Score is N + Strength and the tier's table
		// replaces armor's base thresholds (the stored values then hold just the level).
		const bare = text.match(/choose not to equip armor, you have a base armor score of (\d+) \+ your strength/i);
		if (!armored && bare) {
			mods.armorScore += parseInt(bare[1]) + (character.dhTraits?.Strength ?? 0);
			const row = [...text.matchAll(/tier (\d+):\s*(\d+)\s*\/\s*(\d+)/gi)].find((m) => parseInt(m[1]) === tier);
			if (row) {
				mods.thresholds.major += parseInt(row[2]);
				mods.thresholds.severe += parseInt(row[3]);
			}
		}
	});
	// Vitality's "+2 to damage thresholds" stays display-time like the bonuses
	// above, because equipping armor rewrites the stored thresholds.
	Object.values(character.dhAdvancements?.cardChoices ?? {}).forEach((picks) => {
		if (picks.includes("thresholds")) {
			mods.thresholds.major += 2;
			mods.thresholds.severe += 2;
		}
	});
	return mods;
};

/** Gear + feature modifiers combined — the full display-time delta over the
 *  stored base stats, used wherever the sheet or PDF renders derived numbers. */
export const combinedModifiers = (character: DaggerheartCharacter): GearModifiers => {
	const gear = gearModifiers(character.dhWeapons, character.dhArmor);
	const feat = featureModifiers(character);
	return {
		traits: { ...gear.traits },
		evasion: gear.evasion + feat.evasion,
		armorScore: gear.armorScore + feat.armorScore,
		thresholds: {
			major: gear.thresholds.major + feat.thresholds.major,
			severe: gear.thresholds.severe + feat.thresholds.severe,
		},
	};
};

/** "-2 Evasion · -1 Agility" summary for gear cards/hints; "" when empty. */
export const formatGearMods = (m: GearModifiers): string => {
	const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
	const parts: string[] = [];
	if (m.evasion) parts.push(`${sign(m.evasion)} Evasion`);
	if (m.armorScore) parts.push(`${sign(m.armorScore)} Armor Score`);
	TRAIT_NAMES.forEach((t) => {
		const n = m.traits[t];
		if (n) parts.push(`${sign(n)} ${t}`);
	});
	if (m.thresholds.major) parts.push(`${sign(m.thresholds.major)} Major threshold`);
	if (m.thresholds.severe) parts.push(`${sign(m.thresholds.severe)} Severe threshold`);
	return parts.join(" · ");
};

/** Vitals seeded from class config — used to fill gaps for characters that
 *  predate the dh* columns (and as the wizard's starting point). */
export const defaultVitals = (className?: string, level = 1): DHVitals => {
	const cls = getClass(className);
	const hpTotal = cls?.startingHitPoints ?? 6;
	return {
		evasion: cls?.startingEvasion ?? 10,
		proficiency: 1,
		armorScore: 0,
		armorSlots: { total: 0, marked: 0 },
		// HP `marked` = boxes filled = hit points REMAINING (starts full).
		hp: { total: hpTotal, marked: hpTotal, major: 6 + level, severe: 12 + level },
		stress: { total: 6, marked: 0 },
		// Hope `marked` = boxes filled = current Hope; every hero starts with 2.
		hope: { total: 6, marked: 2 },
		conditions: [],
	};
};
