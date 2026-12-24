import assert from "node:assert";
import { featureModifiers, experienceBoostFeature, combinedModifiers } from "../src/utilities/daggerheart";
import { forgeBaseCharacter } from "../src/utilities/submitDaggerheartCharacter";
import cat from "../src/daggerheart-config/domain-cards.json";
import { test } from "vitest";

test("always-on bonuses and Clank", () => {
	const C = cat as any[];
	const card = (n: string) => C.find(c => c.name === n);
	const armor = { name: "Leather Armor", score: 3, thresholds: { major: 6, severe: 13 }, feature: "" };
	const hero = (level: number, loadout: any[], arm: any, vault: any[] = []): any => ({ characterProfile: { class: "Guardian", subclass: "Vengeance", level },
	  dhTraits: { Agility: 0, Strength: 2, Finesse: 0, Instinct: 0, Presence: 0, Knowledge: 0 }, dhArmor: arm, dhVitals: { proficiency: 2 },
	  dhDomainCards: { loadout, vault }, dhAdvancements: { markedTraits: [], perLevel: {}, subclassUnlocked: { specialization: false, mastery: false } } });
	let m = featureModifiers(hero(5, [card("Fortified Armor"), card("Armorer")], armor));
	assert.equal(m.thresholds.major, 2); assert.equal(m.thresholds.severe, 2); assert.equal(m.armorScore, 1);
	m = featureModifiers(hero(5, [card("Fortified Armor"), card("Armorer")], null));
	assert.equal(m.thresholds.major, 0); assert.equal(m.armorScore, 0);
	m = featureModifiers(hero(5, [], armor, [card("Fortified Armor")]));
	assert.equal(m.thresholds.major, 0, "vault inactive");
	// Bare Bones: tier 3 = 13/31, armor 3 + Strength 2
	m = featureModifiers(hero(5, [card("Bare Bones")], null));
	assert.equal(m.armorScore, 5); assert.equal(m.thresholds.major, 13); assert.equal(m.thresholds.severe, 31);
	m = featureModifiers(hero(1, [card("Bare Bones")], { name: "", score: 0, thresholds: { major: 0, severe: 0 }, feature: "" }));
	assert.equal(m.thresholds.major, 9); assert.equal(m.thresholds.severe, 19); assert.equal(m.armorScore, 5);
	m = featureModifiers(hero(9, [card("Bare Bones")], armor));
	assert.equal(m.armorScore, 0); assert.equal(m.thresholds.major, 0, "armored: no Bare Bones");
	assert.equal(featureModifiers(hero(9, [card("Bare Bones")], null)).thresholds.severe, 38);
	// combined includes feature armor score
	assert.equal(combinedModifiers(hero(5, [card("Armorer")], armor)).armorScore, 1);
	// Clank
	assert.equal(experienceBoostFeature({ ancestry: "Clank" })?.name, "Purposeful Design");
	assert.equal(experienceBoostFeature({ ancestry: "Human" }), undefined);
	const draft: any = { name: "x", level: 1, class: "Guardian", subclass: "Vengeance", ancestry: "Clank", community: "Highborne", traits: {}, weapons: { primary: null, secondary: null }, armor,
	  background: [], experiences: [{ name: "a", bonus: 2 }, { name: "b", bonus: 2 }], domainCards: [], connections: [], boostedExperience: 1 };
	assert.deepEqual(forgeBaseCharacter(draft).dhExperiences!.map(e => e.bonus), [2, 3]);
	assert.deepEqual(forgeBaseCharacter({ ...draft, ancestry: "Human" }).dhExperiences!.map(e => e.bonus), [2, 2], "ignored for non-Clank");
	assert.deepEqual(draft.experiences.map((e: any) => e.bonus), [2, 2], "draft not mutated");
});
