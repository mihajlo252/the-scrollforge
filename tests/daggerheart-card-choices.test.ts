import assert from "node:assert";
import { pendingCardChoices, cardChoiceValid, applyCardChoice, isVaultLocked } from "../src/utilities/daggerheartCardChoices";
import { featureModifiers, cardChoiceKind } from "../src/utilities/daggerheart";
import cat from "../src/daggerheart-config/domain-cards.json";
import { test } from "vitest";

test("Vitality and Master of the Craft choices", () => {
	const C = cat as any[];
	const V = C.find(c => c.name === "Vitality"), M = C.find(c => c.name === "Master of the Craft"), other = C.find(c => c.name === "Get Back Up");
	assert.equal(cardChoiceKind(V), "vitality"); assert.equal(cardChoiceKind(M), "craft"); assert.equal(cardChoiceKind(other), undefined);
	assert.deepEqual(C.filter(c => cardChoiceKind(c)).map(c => c.name).sort(), ["Master of the Craft", "Vitality"]);
	const hero: any = { characterProfile: { class: "Guardian", level: 9 }, dhDomainCards: { loadout: [V, other, M], vault: [] },
	  dhVitals: { evasion: 9, proficiency: 3, armorScore: 4, armorSlots: { total: 4, marked: 1 }, hp: { total: 7, marked: 5, major: 15, severe: 30 }, stress: { total: 6, marked: 2 }, hope: { total: 6, marked: 2 }, conditions: [] },
	  dhExperiences: [{ name: "a", bonus: 2 }, { name: "b", bonus: 2 }, { name: "c", bonus: 3 }], dhAdvancements: { markedTraits: [], perLevel: {}, subclassUnlocked: { specialization: false, mastery: false } } };
	assert.deepEqual(pendingCardChoices(hero).map(c => c.name), ["Vitality", "Master of the Craft"]);
	// validity
	assert(!cardChoiceValid(V, ["hp"], 3)); assert(!cardChoiceValid(V, ["hp", "hp"], 3)); assert(cardChoiceValid(V, ["hp", "thresholds"], 3));
	assert(cardChoiceValid(M, ["3:1"], 3)); assert(!cardChoiceValid(M, ["2:1"], 3)); assert(cardChoiceValid(M, ["2:0", "2:2"], 3));
	assert(!cardChoiceValid(M, ["2:0", "2:0"], 3)); assert(!cardChoiceValid(M, ["3:0", "3:1"], 3)); assert(!cardChoiceValid(M, ["3:5"], 3));
	// apply vitality
	let h = { ...hero, ...applyCardChoice(hero, V, ["hp", "thresholds"]) };
	assert.equal(h.dhVitals.hp.total, 8); assert.equal(h.dhVitals.hp.marked, 6); assert.equal(h.dhVitals.stress.total, 6);
	assert.equal(h.dhVitals.hp.major, 15, "stored thresholds untouched");
	assert.deepEqual(h.dhDomainCards.loadout.map((c: any) => c.name), ["Get Back Up", "Master of the Craft"]);
	assert.deepEqual(h.dhDomainCards.vault.map((c: any) => c.name), ["Vitality"]);
	assert.equal(featureModifiers(h).thresholds.major, 2); assert.equal(featureModifiers(h).thresholds.severe, 2);
	assert(isVaultLocked(h, V)); assert(!isVaultLocked(h, M)); assert(!isVaultLocked(hero, V));
	assert.deepEqual(pendingCardChoices(h).map(c => c.name), ["Master of the Craft"]);
	assert.equal(hero.dhVitals.hp.total, 7, "input not mutated");
	// apply craft
	h = { ...h, ...applyCardChoice(h, M, ["2:0", "2:2"]) };
	assert.deepEqual(h.dhExperiences.map((e: any) => e.bonus), [4, 2, 5]);
	assert.equal(pendingCardChoices(h).length, 0); assert.deepEqual(Object.keys(h.dhAdvancements.cardChoices).sort(), ["master of the craft", "vitality"]);
	assert.equal(h.dhVitals.hp.total, 8, "vitality kept");
	// stress + hp, hero with no advancements object
	const bare: any = { ...hero, dhAdvancements: undefined, dhDomainCards: { loadout: [], vault: [V] } };
	const b = { ...bare, ...applyCardChoice(bare, V, ["stress", "hp"]) };
	assert.equal(b.dhVitals.stress.total, 7); assert.equal(featureModifiers(b).thresholds.major, 0); assert.equal(b.dhDomainCards.vault.length, 1);
});
