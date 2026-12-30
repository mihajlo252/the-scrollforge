import { describe, expect, it } from "vitest";
import { canReveal, moduleIsValid, newModule, nextOrder, pageLabel, sortActs, tidyModule } from "../src/sections/Campaigns/Acts/actHelpers";

const page = (id: string, sortOrder: number | null, kind?: "act" | "note"): CampaignAct => ({
	id,
	campaignID: "k",
	title: id,
	sortOrder,
	revealed: false,
	modules: [],
	created_at: `2026-01-01T00:00:0${id.length}Z`,
	kind,
});

describe("GM notes beside acts", () => {
	it("numbers acts as if the notes weren't there", () => {
		const pages = sortActs([page("world", 0, "note"), page("second", 2), page("first", 1, "act")]);
		expect(pages.map((p, i) => `${pageLabel(p, i)} ${p.id}`)).toEqual(["Act I first", "Act II second", "GM notes world"]);
	});

	it("puts a new or moved page after the others of its kind", () => {
		const pages = [page("a", 0), page("b", 4), page("n", 7, "note")];
		expect(nextOrder(pages, "act")).toBe(5);
		expect(nextOrder(pages, "note")).toBe(8);
		expect(nextOrder([], "note")).toBe(0);
	});

	it("saves a table without its empty rows", () => {
		const table = newModule("table", "dnd") as TableModule;
		expect(moduleIsValid(table)).toBe(false);
		table.rows[1].cells[0] = "Ash";
		expect(moduleIsValid(table)).toBe(true);
		expect((tidyModule(table) as TableModule).rows).toEqual([table.rows[1]]);
	});

	it("never offers to reveal a secret", () => {
		expect(canReveal(newModule("secret", "dnd"))).toBe(false);
		expect(canReveal(newModule("table", "dnd"))).toBe(true);
	});
});
