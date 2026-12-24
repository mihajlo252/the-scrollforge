import assert from "node:assert";
import { advancementContext as ctxOf, choiceIsValid, commitLevelUp, applyLevelUps } from "../src/utilities/daggerheartLevelUp";
import { creationBonuses, grantsDomainCard } from "../src/utilities/daggerheart";
import cat from "../src/daggerheart-config/domain-cards.json";
import subs from "../src/daggerheart-config/subclasses.json";
import { test } from "vitest";

test("subclass upgrades that grant domain cards", () => {
	const C = cat as any[];
	const hero = (subclass: string, level: number, unlocked = { specialization: false, mastery: false }, cls = "Wizard", cards: any[] = []): any => ({
	  characterProfile: { class: cls, subclass, level }, dhDomainCards: { loadout: cards.slice(0,5), vault: cards.slice(5) },
	  dhExperiences: [{name:"a",bonus:2},{name:"b",bonus:2}], dhAdvancements: { markedTraits: [], perLevel: {}, subclassUnlocked: unlocked } });
	const n = (h: any) => h.dhDomainCards.loadout.length + h.dhDomainCards.vault.length;
	const SOK = "School of Knowledge";
	// which tiers grant
	assert.equal(ctxOf(hero(SOK,4),C).subclassCardGrant, "Accomplished");
	assert.equal(ctxOf(hero(SOK,7,{specialization:true,mastery:false}),C).subclassCardGrant, "Brilliant");
	assert.equal(ctxOf(hero(SOK,7,{specialization:true,mastery:true}),C).subclassCardGrant, undefined);
	assert.equal(ctxOf(hero("School of War",4),C).subclassCardGrant, undefined);
	const granting = (subs as any[]).filter(s=>["specialization","mastery"].some(t=>s[t].features.some(grantsDomainCard))).map(s=>s.name);
	assert.deepEqual(granting,[SOK]);
	// validity
	const h = hero(SOK,4), ctx = ctxOf(h,C), [a,b] = ctx.browseable;
	assert(!choiceIsValid({id:"subclass"},ctx)); assert(choiceIsValid({id:"subclass",card:a},ctx));
	assert(choiceIsValid({id:"subclass"},ctxOf(hero("School of War",4),C)));
	assert(choiceIsValid({id:"subclass"},{...ctx,browseable:[]}));
	assert(!choiceIsValid({id:"domain"},ctx)); assert(choiceIsValid({id:"domain",card:b},ctx));
	// a card that became owned is no longer valid
	assert(!choiceIsValid({id:"subclass",card:a},ctxOf(hero(SOK,4,undefined,"Wizard",[a]),C)));
	assert(!choiceIsValid({id:"domain",card:a},ctxOf(hero(SOK,4,undefined,"Wizard",[a]),C)));
	// commit: spec + extra domain + level card = 3 cards
	const c3 = ctx.browseable[2];
	let r = commitLevelUp(h,[{id:"subclass",card:a},{id:"domain",card:b}],c3).patch as any;
	assert.equal(n(r),3); assert(r.dhAdvancements.subclassUnlocked.specialization); assert(!r.dhAdvancements.subclassUnlocked.mastery);
	// loadout overflow goes to the vault
	r = commitLevelUp(hero(SOK,4,undefined,"Wizard",ctx.browseable.slice(5,10)),[{id:"subclass",card:a}]).patch as any;
	assert.equal(r.dhDomainCards.loadout.length,5); assert.deepEqual(r.dhDomainCards.vault.map((c:any)=>c.name),[a.name]);
	// leftover pick on another subclass is ignored
	r = commitLevelUp(hero("School of War",4),[{id:"subclass",card:a}]).patch as any; assert.equal(n(r),0);
	// mastery, and fold through creation
	r = commitLevelUp(hero(SOK,7,{specialization:true,mastery:false}),[{id:"subclass",card:a}]).patch as any;
	assert.equal(n(r),1); assert(r.dhAdvancements.subclassUnlocked.mastery);
	const f = applyLevelUps(hero(SOK,1),8,{5:[{id:"subclass",card:a}],8:[{id:"subclass",card:b}]});
	assert.equal(n(f),2);
	// creation unchanged
	assert.equal(creationBonuses({subclass:SOK}).domainCards,1); assert.equal(creationBonuses({subclass:"School of War"}).domainCards,0);
});
