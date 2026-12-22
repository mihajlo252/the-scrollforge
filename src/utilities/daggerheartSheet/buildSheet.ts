import { PDFDocument, PDFPage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import {
	combinedModifiers,
	getAncestry,
	getClass,
	getCommunity,
	getSubclass,
	multiclassOf,
	spellcastTraits,
	subclassTiersActive,
	TRAIT_NAMES,
	type DescBlock,
	type Feature,
} from "../daggerheart";
import {
	C,
	CONTENT_BOTTOM,
	Flow,
	MARGIN,
	PAGE_H,
	PAGE_W,
	box,
	circle,
	clean,
	diamond,
	fit,
	fmtMod,
	hline,
	label,
	labelWidth,
	paragraphs,
	wrap,
	text,
	type Block,
	type Fonts,
	type Para,
} from "./pdfLayout";

/* The Scrollforge's own Daggerheart character sheet, drawn from scratch (no
 * template PDF). Page 1 holds the at-the-table numbers; features, domain cards
 * and the hero's background flow onto as many pages as they need. Trackers (HP,
 * Stress, Hope, armor slots, gold) are left empty for pencil. */

export interface SheetFontBytes {
	display: ArrayBuffer | Uint8Array;
	displayBold: ArrayBuffer | Uint8Array;
	body: ArrayBuffer | Uint8Array;
	italic: ArrayBuffer | Uint8Array;
	bodyBold: ArrayBuffer | Uint8Array;
}

const CREDIT =
	"Includes material from the Daggerheart System Reference Document 1.0 © Critical Role, LLC, used under the Darrington Press Community Gaming License. Daggerheart™ Compatible.";

const CONTENT_W = PAGE_W - MARGIN * 2;
const LEFT = { x: MARGIN, width: 250 };
const RIGHT = { x: MARGIN + 268, width: CONTENT_W - 268 };
const TWO_COLUMNS = [
	{ x: MARGIN, width: (CONTENT_W - 18) / 2 },
	{ x: MARGIN + (CONTENT_W - 18) / 2 + 18, width: (CONTENT_W - 18) / 2 },
];

/** "BLADE" / "blade" → "Blade". Names from the game data keep their own casing. */
const cap = (s?: string) => clean(s).toLowerCase().replace(/(^|[\s(/-])\w/g, (m) => m.toUpperCase());

const descParas = (desc?: DescBlock[]): Para[] =>
	(desc ?? []).flatMap((b) => (b.paragraph ? [{ text: b.paragraph }] : (b.list ?? []).map((t) => ({ text: t, bullet: true }))));

/** Domain card text is plain text; lines starting with a bullet become list items. */
const cardParas = (s: string): Para[] =>
	clean(s)
		.split("\n")
		.filter((l) => l.trim())
		.map((l) => (/^\s*[•\-*]\s+/.test(l) ? { text: l.replace(/^\s*[•\-*]\s+/, ""), bullet: true } : { text: l }));

/* ---------- Flowing blocks ---------- */

const heading = (f: Fonts, title: string, sub?: string): Block => ({
	height: () => 24,
	keepWithNext: true,
	gapAfter: 6,
	draw: (page, x, top, w) => {
		text(page, fit(f.display, title, 15, w - 110), x, top + 15, f.display, 15);
		if (sub) label(page, fit(f.body, sub, 6.8, 140), x + w, top + 14, f.body, 6.8, C.faint, "right", 0.7);
		hline(page, x, x + w, top + 21, C.gold, 0.9);
	},
});

const bodyStyle = (f: Fonts) => ({ font: f.body, size: 8.7, leading: 11, color: C.ink });

const feature = (f: Fonts, name: string, paras: Para[], tag?: string): Block => {
	const body = (w: number) => paragraphs(paras, bodyStyle(f), w);
	// Long names wrap beside the tag instead of being cut off.
	const titleLines = (w: number) => wrap(f.bodyBold, 10.5, name, w - 10 - (tag ? labelWidth(tag, f.body, 6.2, 0.6) + 12 : 0));
	const titleH = (w: number) => titleLines(w).length * 12.5;
	return {
		gapAfter: 10,
		height: (w) => titleH(w) + 2.5 + body(w).height,
		draw: (page, x, top, w) => {
			diamond(page, x + 3, top + 7, 2.6, C.gold);
			titleLines(w).forEach((line, i) => text(page, line, x + 10, top + 10.5 + i * 12.5, f.bodyBold, 10.5));
			if (tag) label(page, tag, x + w, top + 10, f.body, 6.2, C.faint, "right", 0.6);
			body(w).draw(page, x, top + titleH(w) + 2.5);
		},
	};
};

const lockedFeature = (f: Fonts, name: string, tag: string, hint: string): Block => ({
	gapAfter: 10,
	height: () => 26,
	draw: (page, x, top, w) => {
		diamond(page, x + 3, top + 7, 2.6, C.rule);
		text(page, fit(f.bodyBold, name, 10.5, w - 96), x + 10, top + 10.5, f.bodyBold, 10.5, C.faint);
		label(page, tag, x + w, top + 10, f.body, 6.2, C.faint, "right", 0.6);
		text(page, hint, x + 10, top + 23, f.italic, 8.5, C.faint);
	},
});

const domainCard = (f: Fonts, card: DomainCard): Block => {
	const pad = 7;
	const body = (w: number) => paragraphs(cardParas(card.text), bodyStyle(f), w - pad * 2);
	return {
		gapAfter: 10,
		height: (w) => 34 + body(w).height + pad,
		draw: (page, x, top, w) => {
			const h = 34 + body(w).height + pad;
			box(page, x, top, w, h, { border: C.rule });
			box(page, x, top, w, 27, { fill: C.panel });
			hline(page, x, x + w, top + 27, C.rule);
			box(page, x, top, 2.2, h, { fill: C.gold });
			text(page, fit(f.bodyBold, card.name, 10.5, w - 70), x + pad + 2, top + 12.5, f.bodyBold, 10.5);
			label(page, `Level ${card.level}`, x + w - pad, top + 12, f.body, 6.4, C.soft, "right", 0.6);
			const meta = [cap(card.domain), cap(card.type), `Recall ${card.recall}`].filter(Boolean).join("  ·  ");
			label(page, meta, x + pad + 2, top + 22.5, f.body, 6.2, C.faint, "left", 0.6);
			body(w).draw(page, x + pad + 2, top + 32);
		},
	};
};

const ruledLines = (count: number, gap = 17) => ({
	height: () => count * gap,
	draw: (page: PDFPage, x: number, top: number, w: number) => {
		for (let i = 1; i <= count; i++) hline(page, x, x + w, top + i * gap);
	},
});

const bio = (f: Fonts, entries: DHBioEntry[] | undefined): Block => {
	const list = (entries ?? []).filter((e) => clean(e.q).trim() || clean(e.a).trim());
	if (!list.length) return { ...ruledLines(7), gapAfter: 12 };
	const parts = (w: number) =>
		list.map((e) => ({
			q: paragraphs([{ text: e.q }], { font: f.bodyBold, size: 9, leading: 11.2 }, w),
			a: paragraphs([{ text: e.a || " " }], { font: f.body, size: 9, leading: 11.2, color: C.soft }, w),
		}));
	return {
		gapAfter: 12,
		height: (w) => parts(w).reduce((h, p, i) => h + (i ? 8 : 0) + p.q.height + 2 + Math.max(p.a.height, 11.2), 0),
		draw: (page, x, top, w) => {
			let y = top;
			parts(w).forEach((p, i) => {
				if (i) y += 8;
				p.q.draw(page, x, y);
				y += p.q.height + 2;
				p.a.draw(page, x, y);
				y += Math.max(p.a.height, 11.2);
			});
		},
	};
};

/** Ruled lines for notes, sized to the space left in the column. */
const notes = (f: Fonts, height: number): Block => {
	const gap = 17;
	const rows = Math.floor((height - 14) / gap);
	return {
		height: () => 14 + rows * gap,
		draw: (page, x, top, w) => {
			label(page, "Notes", x, top + 9, f.body, 6.6, C.gold, "left", 0.8);
			for (let i = 1; i <= rows; i++) hline(page, x, x + w, top + 14 + i * gap);
		},
	};
};

/* ---------- Page 1 right column ---------- */

const gearCard = (f: Fonts, kind: string, name: string, meta: string, featureText: string): Block => {
	const pad = 7;
	const body = (w: number) => paragraphs([{ text: featureText }], { font: f.italic, size: 8.6, leading: 10.8, color: C.soft }, w - pad * 2);
	const blank = !name;
	return {
		gapAfter: 10,
		height: (w) => (blank ? 58 : 40 + (featureText ? body(w).height + 3 : 0) + pad),
		draw: (page, x, top, w) => {
			const h = blank ? 58 : 40 + (featureText ? body(w).height + 3 : 0) + pad;
			box(page, x, top, w, h, { border: C.rule });
			label(page, kind, x + pad, top + 11, f.body, 6.4, C.gold, "left", 0.8);
			if (blank) {
				hline(page, x + pad, x + w - pad, top + 32);
				hline(page, x + pad, x + w - pad, top + 49);
				return;
			}
			text(page, fit(f.bodyBold, name, 11, w - pad * 2), x + pad, top + 25, f.bodyBold, 11);
			text(page, fit(f.body, meta, 8.4, w - pad * 2), x + pad, top + 36, f.body, 8.4, C.soft);
			if (featureText) body(w).draw(page, x + pad, top + 40);
		},
	};
};

const inventory = (f: Fonts, items: DHInventoryItem[]): Block => {
	const rows = Math.max(items.length + 2, 7);
	const gap = 16.5;
	return {
		gapAfter: 10,
		height: () => 14 + rows * gap,
		draw: (page, x, top, w) => {
			label(page, "Inventory", x, top + 9, f.body, 6.6, C.gold, "left", 0.8);
			for (let i = 0; i < rows; i++) {
				const base = top + 14 + (i + 1) * gap;
				hline(page, x, x + w, base);
				const item = items[i];
				if (!item) continue;
				const qty = item.qty > 1 ? `${item.qty}× ` : "";
				const note = item.note ? `  — ${item.note}` : "";
				text(page, fit(f.body, `${qty}${item.name}${note}`, 9.2, w - 4), x + 2, base - 4, f.body, 9.2);
			}
		},
	};
};

const gold = (f: Fonts): Block => ({
	height: () => 52,
	draw: (page, x, top, w) => {
		label(page, "Gold", x, top + 9, f.body, 6.6, C.gold, "left", 0.8);
		const rowLabel = (s: string, y: number) => text(page, s, x, y, f.body, 8.6, C.soft);
		rowLabel("Handfuls", top + 26);
		for (let i = 0; i < 10; i++) circle(page, x + 62 + i * 13, top + 23, 4.2, false);
		rowLabel("Bags", top + 43);
		for (let i = 0; i < 10; i++) box(page, x + 57.5 + i * 13, top + 35, 9, 9, { border: C.ink });
		text(page, "Chest", x + w - 44, top + 43, f.body, 8.6, C.soft);
		box(page, x + w - 14, top + 33, 13, 11, { border: C.ink });
	},
});

/* ---------- Page 1 fixed parts ---------- */

/** Display names, taken from the game data where it knows them. */
const names = (ch: DaggerheartCharacter) => {
	const p = ch.characterProfile;
	// Some entries are stored in capitals ("BARD"); those get title case.
	const tidy = (s?: string) => (s && s === s.toUpperCase() ? cap(s) : clean(s));
	return {
		class: tidy(getClass(p.class)?.name ?? cap(p.class)),
		subclass: tidy(getSubclass(p.subclass)?.name ?? p.subclass),
		ancestry: tidy(getAncestry(p.ancestry)?.name ?? cap(p.ancestry)),
		community: tidy(getCommunity(p.community)?.name ?? cap(p.community)),
	};
};

const drawHeader = (page: PDFPage, f: Fonts, ch: DaggerheartCharacter) => {
	const p = ch.characterProfile;
	const n = names(ch);
	text(page, fit(f.displayBold, p.name || ch.name || "", 30, CONTENT_W - 90), MARGIN, MARGIN + 25, f.displayBold, 30);
	const line2 = [n.class, n.subclass].filter(Boolean).join("  ·  ");
	text(page, fit(f.bodyBold, line2, 11.5, CONTENT_W - 90), MARGIN, MARGIN + 44, f.bodyBold, 11.5, C.gold);
	const line3 = [n.ancestry, n.community, p.domains && `Domains: ${p.domains}`].filter(Boolean).join("  ·  ");
	text(page, fit(f.body, line3, 10, CONTENT_W - 90), MARGIN, MARGIN + 59, f.body, 10, C.soft);

	// Level medallion
	const cx = PAGE_W - MARGIN - 30;
	const cy = MARGIN + 30;
	circle(page, cx, cy, 29, false, C.gold);
	circle(page, cx, cy, 26, false, C.rule);
	label(page, "Level", cx, cy - 9, f.body, 6, C.faint, "center", 0.8);
	text(page, String(p.level || 1), cx, cy + 14, f.displayBold, 26, C.ink, "center");

	hline(page, MARGIN, PAGE_W - MARGIN, MARGIN + 70, C.gold, 1.3);
};

const drawTraits = (page: PDFPage, f: Fonts, ch: DaggerheartCharacter, gearTraits: Partial<Record<DHTraitName, number>>, top: number) => {
	const gap = 8;
	const w = (CONTENT_W - gap * 5) / 6;
	const spellcast = new Set(spellcastTraits(ch).map((t) => t.toLowerCase()));
	TRAIT_NAMES.forEach((name, i) => {
		const x = MARGIN + i * (w + gap);
		box(page, x, top, w, 54, { border: C.rule });
		label(page, name, x + w / 2, top + 13, f.body, 7, C.soft, "center", 0.9);
		const value = ch.dhTraits ? (ch.dhTraits[name] ?? 0) + (gearTraits[name] ?? 0) : null;
		if (value !== null) text(page, fmtMod(value), x + w / 2, top + 39, f.displayBold, 24, C.ink, "center");
		if (spellcast.has(name.toLowerCase())) label(page, "Spellcast", x + w / 2, top + 49.5, f.body, 5.4, C.gold, "center", 0.6);
	});
};

/** Evasion, armor, thresholds, trackers and experiences. Returns where it ends. */
const drawLeftColumn = (page: PDFPage, f: Fonts, ch: DaggerheartCharacter, top: number) => {
	const v = ch.dhVitals;
	const gear = combinedModifiers(ch);
	const { x, width: w } = LEFT;
	let y = top;

	const stat = (bx: number, title: string, value: string) => {
		box(page, bx, y, 74, 58, { border: C.rule });
		label(page, title, bx + 37, y + 13, f.body, 6.6, C.soft, "center", 0.8);
		text(page, value, bx + 37, y + 45, f.displayBold, 27, C.ink, "center");
	};
	stat(x, "Evasion", v ? String(v.evasion + gear.evasion) : "");
	stat(x + 82, "Armor Score", v ? String(v.armorScore + gear.armorScore) : "");
	label(page, "Proficiency", x + 168, y + 13, f.body, 6.6, C.soft, "left", 0.8);
	const prof = Math.min(v?.proficiency ?? 0, 6);
	for (let i = 0; i < 6; i++) circle(page, x + 172 + i * 13, y + 31, 4.2, i < prof);
	y += 72;

	// Damage thresholds: a hit below Major marks 1 HP, Major marks 2, Severe marks 3.
	label(page, "Damage thresholds", x, y + 8, f.body, 6.6, C.gold, "left", 0.8);
	y += 13;
	const major = v ? v.hp.major + gear.thresholds.major : null;
	const severe = v ? v.hp.severe + gear.thresholds.severe : null;
	const cw = w / 3;
	const cells: [string, string, string][] = [
		["Minor", major !== null ? `below ${major}` : "", "mark 1 HP"],
		["Major", major !== null ? `${major}+` : "", "mark 2 HP"],
		["Severe", severe !== null ? `${severe}+` : "", "mark 3 HP"],
	];
	cells.forEach(([name, value, note], i) => {
		const cx = x + i * cw;
		box(page, cx, y, cw, 46, { border: C.rule, fill: i === 0 ? undefined : C.panel });
		label(page, name, cx + cw / 2, y + 11, f.body, 6.6, C.soft, "center", 0.8);
		const big = i > 0;
		text(page, value, cx + cw / 2, y + (big ? 29 : 27), big ? f.displayBold : f.body, big ? 17 : 10, C.ink, "center");
		text(page, note, cx + cw / 2, y + 40, f.italic, 7.4, C.faint, "center");
	});
	y += 60;

	// Pencil trackers
	const tracker = (title: string, count: number, shape: "box" | "diamond") => {
		const perRow = 12;
		const rows = Math.max(1, Math.ceil(count / perRow));
		label(page, title, x, y + 10, f.body, 6.6, C.soft, "left", 0.8);
		for (let i = 0; i < count; i++) {
			const bx = x + 78 + (i % perRow) * 14;
			const by = y + 2 + Math.floor(i / perRow) * 15;
			if (shape === "box") box(page, bx, by, 10.5, 10.5, { border: C.ink });
			else diamond(page, bx + 5.25, by + 5.25, 5.4);
		}
		y += rows * 15 + 7;
	};
	tracker("Hit points", v?.hp.total ?? 6, "box");
	tracker("Stress", v?.stress.total ?? 6, "box");
	tracker("Armor slots", v ? v.armorScore + gear.armorScore : 0, "box");
	tracker("Hope", v?.hope.total ?? 6, "diamond");
	y += 6;

	// Experiences
	label(page, "Experiences", x, y + 8, f.body, 6.6, C.gold, "left", 0.8);
	y += 12;
	const exps = ch.dhExperiences ?? [];
	const rows = Math.max(exps.length, 5);
	for (let i = 0; i < rows; i++) {
		const base = y + (i + 1) * 18;
		hline(page, x, x + w - 22, base);
		circle(page, x + w - 8, base - 5, 8, false, C.rule);
		const exp = exps[i];
		if (!exp) continue;
		text(page, fit(f.body, exp.name, 9.6, w - 30), x + 2, base - 4, f.body, 9.6);
		text(page, fmtMod(exp.bonus), x + w - 8, base - 1.8, f.bodyBold, 9, C.ink, "center");
	}
	return y + rows * 18;
};

const drawFooter = (page: PDFPage, f: Fonts, index: number, total: number) => {
	const top = PAGE_H - MARGIN - 13;
	hline(page, MARGIN, PAGE_W - MARGIN, top, C.rule, 0.5);
	const pageText = `${index + 1} / ${total}`;
	text(page, fit(f.body, CREDIT, 6.4, CONTENT_W - 40), MARGIN, top + 10, f.body, 6.4, C.faint);
	text(page, pageText, PAGE_W - MARGIN, top + 10, f.body, 6.4, C.faint, "right");
};

/* ---------- The whole sheet ---------- */

const featureBlocks = (f: Fonts, ch: DaggerheartCharacter): Block[] => {
	const p = ch.characterProfile;
	const cls = getClass(p.class);
	const sub = getSubclass(p.subclass);
	const tiers = subclassTiersActive(ch);
	const mc = multiclassOf(ch);
	const ancestry = getAncestry(p.ancestry);
	const community = getCommunity(p.community);
	const blocks: Block[] = [];
	const feats = (list: Feature[] | undefined, tag: string) => (list ?? []).map((ft) => feature(f, ft.name, descParas(ft.description), tag));

	const n = names(ch);
	blocks.push(heading(f, n.class || "Class", p.domains ? `Domains: ${p.domains}` : undefined));
	if (cls?.hopeFeature) blocks.push(feature(f, cls.hopeFeature.name, descParas(cls.hopeFeature.description), "Hope feature"));
	blocks.push(...feats(cls?.classFeatures, "Class feature"));

	if (sub) {
		blocks.push(heading(f, sub.name, sub.spellcastTrait ? `Spellcast: ${sub.spellcastTrait}` : undefined));
		blocks.push(...feats(sub.foundation.features, "Foundation"));
		const tier = (list: Feature[], name: string, on: boolean, hint: string) =>
			on ? feats(list, name) : list.map((ft) => lockedFeature(f, ft.name, `${name} · locked`, hint));
		blocks.push(...tier(sub.specialization.features, "Specialization", tiers.specialization, "Unlocks with a subclass upgrade (level 5+)."));
		blocks.push(...tier(sub.mastery.features, "Mastery", tiers.mastery, "Unlocks with a subclass upgrade (level 8+)."));
	}

	if (mc) {
		blocks.push(heading(f, `Multiclass · ${cap(mc.class)}`, mc.domain ? `Domain: ${cap(mc.domain)}` : undefined));
		blocks.push(...feats(mc.cls?.classFeatures, "Class feature"));
		if (mc.subclass) blocks.push(...feats(mc.subclass.foundation.features, `${mc.subclass.name} · Foundation`));
	}

	if (ancestry || community) {
		blocks.push(heading(f, "Heritage", [n.ancestry, n.community].filter(Boolean).join(" · ")));
		blocks.push(...feats(ancestry?.features, `Ancestry · ${ancestry?.name ?? ""}`));
		blocks.push(...feats(community?.features, `Community · ${community?.name ?? ""}`));
	}

	const loadout = ch.dhDomainCards?.loadout ?? [];
	const vault = ch.dhDomainCards?.vault ?? [];
	if (loadout.length || vault.length) {
		blocks.push(heading(f, "Domain cards", `Loadout ${loadout.length} / 5`));
		blocks.push(...loadout.map((card) => domainCard(f, card)));
		if (vault.length) {
			const names = vault.map((c) => `${c.name} (${cap(c.domain)} ${c.level})`).join(", ");
			blocks.push(feature(f, "Vault", [{ text: names }], `${vault.length} card${vault.length === 1 ? "" : "s"}`));
		}
	}

	blocks.push(heading(f, "Background"));
	blocks.push(bio(f, ch.dhBio?.background));
	blocks.push(heading(f, "Connections"));
	blocks.push(bio(f, ch.dhBio?.connections));
	return blocks;
};

export const buildDaggerheartSheet = async (ch: DaggerheartCharacter, bytes: SheetFontBytes): Promise<Uint8Array> => {
	const doc = await PDFDocument.create();
	doc.registerFontkit(fontkit);
	const embed = (b: ArrayBuffer | Uint8Array) => doc.embedFont(b, { subset: false });
	const f: Fonts = {
		display: await embed(bytes.display),
		displayBold: await embed(bytes.displayBold),
		body: await embed(bytes.body),
		italic: await embed(bytes.italic),
		bodyBold: await embed(bytes.bodyBold),
	};
	const p = ch.characterProfile;
	doc.setTitle(`${p.name || ch.name || "Hero"} · Daggerheart character sheet`);
	doc.setCreator("The Scrollforge");
	doc.setProducer("The Scrollforge");

	const first = doc.addPage([PAGE_W, PAGE_H]);
	drawHeader(first, f, ch);
	const gear = combinedModifiers(ch);
	drawTraits(first, f, ch, gear.traits, MARGIN + 82);
	const columnsTop = MARGIN + 150;
	const leftEnd = drawLeftColumn(first, f, ch, columnsTop);
	const leftSpace = CONTENT_BOTTOM - (leftEnd + 14);
	if (leftSpace >= 60) notes(f, leftSpace).draw(first, LEFT.x, leftEnd + 14, LEFT.width);

	// Continuation pages: a small running head, then two columns.
	const continued = (page: PDFPage) => {
		label(page, [p.name || ch.name, names(ch).class].filter(Boolean).join("  ·  "), MARGIN, MARGIN + 8, f.body, 6.8, C.faint, "left", 0.8);
		hline(page, MARGIN, PAGE_W - MARGIN, MARGIN + 14, C.gold, 0.9);
		return { columns: TWO_COLUMNS, top: MARGIN + 28 };
	};
	const flow = new Flow(doc, continued, { page: first, columns: [RIGHT], top: columnsTop });

	const w = ch.dhWeapons;
	const weaponMeta = (wp: DHWeapon) => [cap(wp.trait), cap(wp.range), [wp.damage, wp.dtype].filter(Boolean).join(" "), cap(wp.burden)].filter(Boolean).join("  ·  ");
	const a = ch.dhArmor;
	flow.add([
		gearCard(f, "Primary weapon", w?.primary?.name ?? "", w?.primary ? weaponMeta(w.primary) : "", w?.primary?.feature ?? ""),
		gearCard(f, "Secondary weapon", w?.secondary?.name ?? "", w?.secondary ? weaponMeta(w.secondary) : "", w?.secondary?.feature ?? ""),
		gearCard(f, "Active armor", a?.name ?? "", a ? `Base thresholds ${a.thresholds.major} / ${a.thresholds.severe}  ·  Base score ${a.score}` : "", a?.feature ?? ""),
		inventory(f, ch.dhInventory ?? []),
		gold(f),
	]);

	flow.breakPage();
	flow.add(featureBlocks(f, ch));
	if (flow.remaining() >= 80) flow.add([notes(f, flow.remaining())]);

	const pages = doc.getPages();
	pages.forEach((page, i) => drawFooter(page, f, i, pages.length));
	return doc.save();
};

