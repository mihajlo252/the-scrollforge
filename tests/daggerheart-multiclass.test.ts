import assert from "node:assert";
import { advancementContext as ctxOf, choiceIsValid, commitLevelUp } from "../src/utilities/daggerheartLevelUp";
import { featureModifiers, spellcastTraits, heroDomains } from "../src/utilities/daggerheart";
import cat from "../src/daggerheart-config/domain-cards.json";
import { recordMulticlassFoundation } from "../src/utilities/daggerheartLevelUp";
import { test } from "vitest";

test("multiclassing at level up", () => {
	const C = cat as any[];
	const hero = (cls: string, subclass: string, level: number, extra: any = {}): any => ({
	  characterProfile: { class: cls, subclass, level }, dhDomainCards: { loadout: [], vault: [] },
	  dhVitals: { evasion: 10, proficiency: 2, armorScore: 0, armorSlots: { total: 0, marked: 0 }, hp: { total: 6, marked: 6, major: 8, severe: 15 }, stress: { total: 6, marked: 0 }, hope: { total: 6, marked: 2 }, conditions: [] },
	  dhExperiences: [{name:"a",bonus:2},{name:"b",bonus:2}], dhAdvancements: { markedTraits: [], perLevel: {}, subclassUnlocked: { specialization:false, mastery:false }, ...extra } });
	const left = (ctx: any, id: string) => { const o = ctx.options.find((o: any) => o.id === id); return o ? o.slots - (ctx.usage[id] ?? 0) : "absent"; };
	const step = (h: any, picks: any[]) => ({ ...h, ...commitLevelUp(h, picks).patch });

	const w = hero("Warrior", "Call of the Brave", 4);
	let ctx = ctxOf(w, C);
	assert.equal(left(ctx, "multiclass"), 1); assert.equal(left(ctx, "subclass"), 1);
	const mc = { id: "multiclass", multiclass: { class: "Wizard", domain: "CODEX" } };
	assert(!choiceIsValid(mc as any, ctx), "needs a foundation card");
	const mcWar = { id: "multiclass", multiclass: { class: "Wizard", domain: "CODEX", subclass: "School of War" } };
	assert(choiceIsValid(mcWar as any, ctx));
	const w5 = step(w, [mcWar]);
	assert.equal(w5.dhVitals.hp.total, 7, "Battlemage +1 HP"); assert.equal(w5.dhVitals.hp.marked, 7);
	assert.deepEqual(w5.dhAdvancements.multiclass, mcWar.multiclass);
	// same tier: both crossed out
	ctx = ctxOf(w5, C);
	assert.equal(left(ctx, "multiclass"), 0); assert.equal(left(ctx, "subclass"), 0);
	// codex cards only up to half level (6 -> 3)
	const codex = ctx.browseable.filter((c: any) => c.domain === "CODEX").map((c: any) => c.level);
	assert(codex.length > 0 && Math.max(...codex) === 3, "codex max " + Math.max(...codex));
	assert(ctx.browseable.some((c: any) => c.domain === "BLADE" && c.level === 6));
	assert.deepEqual(heroDomains(w5).map(d=>d.toUpperCase()).sort(), ["BLADE","BONE","CODEX"]);
	// tier 4: one subclass upgrade left (Specialization), no second multiclass
	const w7 = { ...w5, characterProfile: { ...w5.characterProfile, level: 7 } };
	ctx = ctxOf(w7, C);
	assert.equal(left(ctx, "subclass"), 1); assert.equal(left(ctx, "multiclass"), 0);
	// subclass taken in tier 3 blocks multiclass that tier, allows it in tier 4
	const s5 = step(w, [{ id: "subclass" }, { id: "hp" }]);
	assert.equal(left(ctxOf(s5, C), "multiclass"), 0);
	assert.equal(left(ctxOf({ ...s5, characterProfile: { ...s5.characterProfile, level: 7 } }, C), "multiclass"), 1);
	// School of Knowledge foundation grants a card, pool includes codex <= half level
	const mcSok: any = { id: "multiclass", multiclass: { class: "Wizard", domain: "CODEX", subclass: "School of Knowledge" } };
	ctx = ctxOf(w, C);
	assert(!choiceIsValid(mcSok, ctx), "SoK needs a card");
	const pool = ctx.multiclassPool("CODEX");
	const codexCard = pool.find((c: any) => c.domain === "CODEX")!;
	assert(codexCard.level <= 3 && !pool.some((c: any) => c.domain === "CODEX" && c.level > 3));
	assert(!choiceIsValid({ ...mcSok, card: C.find(c => c.domain === "CODEX" && c.level === 5) }, ctx));
	assert(choiceIsValid({ ...mcSok, card: codexCard }, ctx));
	const k5 = step(w, [{ ...mcSok, card: codexCard }]);
	assert.equal(k5.dhDomainCards.loadout.length, 1); assert.equal(k5.dhVitals.hp.total, 6);
	// leftover card on a non-granting foundation is ignored
	assert.equal(step(w, [{ ...mcWar, card: codexCard }]).dhDomainCards.loadout.length, 0);
	// passive modifiers + spellcast from the multiclass foundation
	const g = hero("Warrior", "Call of the Brave", 5, { multiclass: { class: "Guardian", domain: "VALOR", subclass: "Stalwart" } });
	assert.equal(featureModifiers(g).thresholds.major, 1);
	assert.deepEqual(spellcastTraits(hero("Warrior", "Call of the Brave", 5, { multiclass: { class: "Wizard", domain: "CODEX", subclass: "School of War" } })), ["KNOWLEDGE"]);
	// old saves without a subclass still work
	assert.equal(featureModifiers(hero("Warrior", "Call of the Brave", 5, { multiclass: { class: "Wizard", domain: "CODEX" } })).thresholds.major, 0);
	{
	  const old = hero("Warrior", "Call of the Brave", 6, { multiclass: { class: "Wizard", domain: "CODEX" } });
	  const p: any = recordMulticlassFoundation(old, "School of War");
	  assert.equal(p.dhVitals.hp.total, 7); assert.equal(p.dhAdvancements.multiclass.subclass, "School of War"); assert.equal(old.dhVitals.hp.total, 6);
	  assert.deepEqual(recordMulticlassFoundation({ ...old, ...p }, "School of Knowledge"), {}, "only once");
	  assert.deepEqual(recordMulticlassFoundation(hero("Warrior", "Call of the Brave", 6), "School of War"), {}, "not multiclassed");
	}
});
