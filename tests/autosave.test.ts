// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";

/* A stand-in database: `reply` decides how each update is answered. */
type Reply = { data?: unknown[] | null; error?: unknown; status?: number };
const db = vi.hoisted(() => ({
	sent: [] as { id: string; patch: Record<string, unknown> }[],
	reply: (async () => ({ data: [{}] })) as (patch: Record<string, unknown>) => Promise<any>,
	session: { user: { id: "me" } } as { user: { id: string } } | null,
	rows: [] as any[],
}));

vi.mock("../src/utilities/toasterSonner", () => ({ toast: vi.fn() }));
vi.mock("../src/supabase/supabase", () => ({
	supabase: {
		auth: { getSession: async () => ({ data: { session: db.session } }), onAuthStateChange: () => {}, signOut: async () => ({ error: null }) },
		from: () => ({
			update: (patch: Record<string, unknown>) => ({
				eq: (_: string, id: string) => ({
					select: () => ({
						abortSignal: () => {
							db.sent.push({ id, patch });
							return db.reply(patch);
						},
					}),
				}),
			}),
			select: () => ({ eq: async () => ({ data: db.rows, error: null }) }),
		}),
	},
}));

const ok = async (): Promise<Reply> => ({ data: [{}], error: null, status: 200 });
const offline = async (): Promise<Reply> => ({ data: null, error: { message: "Failed to fetch" }, status: 0 });

let save: typeof import("../src/utilities/autosaveCharacter");
let stores: typeof import("../src/zustand/stores");

beforeEach(async () => {
	vi.useFakeTimers();
	vi.resetModules();
	vi.spyOn(console, "error").mockImplementation(() => {});
	localStorage.clear();
	Object.assign(db, { sent: [], reply: ok, session: { user: { id: "me" } }, rows: [] });
	save = await import("../src/utilities/autosaveCharacter");
	stores = await import("../src/zustand/stores");
	stores.useUserStore.setState({ user: { id: "me" } as any });
});
afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
});

const waiting = () => JSON.parse(localStorage.getItem("unsaved-characters") ?? "{}");

test("a burst of edits becomes one update", async () => {
	save.queueCharacterSave("a", { currentHP: 5 });
	save.queueCharacterSave("a", { currentHP: 4 });
	save.queueCharacterSave("a", { notes: "hi" });
	await vi.advanceTimersByTimeAsync(1000);
	expect(db.sent).toEqual([{ id: "a", patch: { currentHP: 4, notes: "hi" } }]);
	expect(waiting()).toEqual({});
});

test("a failed save is kept and sent again", async () => {
	db.reply = offline;
	save.queueCharacterSave("a", { currentHP: 3 });
	await vi.advanceTimersByTimeAsync(1000);
	expect(save.useSaveStatus.getState().failing).toBe(true);
	expect(waiting().a.columns.currentHP.value).toBe(3);

	db.reply = ok;
	await vi.advanceTimersByTimeAsync(5000);
	expect(db.sent.at(-1)).toEqual({ id: "a", patch: { currentHP: 3 } });
	expect(save.useSaveStatus.getState().failing).toBe(false);
	expect(waiting()).toEqual({});
});

test("an unsent edit wins over the database's older copy", async () => {
	db.reply = offline;
	save.queueCharacterSave("a", { currentHP: 3 });
	await vi.advanceTimersByTimeAsync(1000);
	db.rows = [{ id: "a", currentHP: 20, notes: "db" }];
	const { getData } = await import("../src/utilities/getData");
	expect(await getData("characters", "me")).toEqual([{ id: "a", currentHP: 3, notes: "db" }]);
});

test("an edit made while a save is running isn't lost, and lands last", async () => {
	let finish!: (r: Reply) => void;
	db.reply = () => new Promise((r) => (finish = r));
	save.queueCharacterSave("a", { currentHP: 9 });
	await vi.advanceTimersByTimeAsync(1000);
	save.queueCharacterSave("a", { currentHP: 8 });
	await vi.advanceTimersByTimeAsync(1000);
	expect(db.sent).toHaveLength(1); // the second waits its turn
	db.reply = ok;
	finish({ data: [{}], error: null, status: 200 });
	await vi.advanceTimersByTimeAsync(0);
	expect(db.sent.map((s) => s.patch.currentHP)).toEqual([9, 8]);
	expect(waiting()).toEqual({});
});

test("one refused column doesn't block the others", async () => {
	db.reply = async (patch) => ("broken" in patch ? { data: null, error: { message: "no column" }, status: 400 } : ok());
	save.queueCharacterSave("a", { currentHP: 7, broken: 1 });
	await vi.advanceTimersByTimeAsync(1000);
	expect(Object.keys(waiting().a.columns)).toEqual(["broken"]);
});

test("without the owner's session nothing is sent or dropped", async () => {
	db.session = null;
	save.queueCharacterSave("a", { currentHP: 2 });
	await vi.advanceTimersByTimeAsync(1000);
	expect(db.sent).toEqual([]);
	expect(waiting().a.columns.currentHP.value).toBe(2);
});

test("edits for a deleted character are let go", async () => {
	db.reply = async () => ({ data: [], error: null, status: 200 });
	save.queueCharacterSave("a", { currentHP: 2 });
	await vi.advanceTimersByTimeAsync(1000);
	expect(waiting()).toEqual({});
});

test("signing out offline keeps unsent edits, and another user can't send them", async () => {
	db.reply = offline;
	save.queueCharacterSave("a", { currentHP: 1 });
	const { signOut } = await import("../src/utilities/signOut");
	const done = signOut();
	await vi.advanceTimersByTimeAsync(4000);
	await done;
	expect(localStorage.length).toBe(1);

	db.sent = [];
	db.reply = ok;
	db.session = { user: { id: "someone-else" } };
	stores.useUserStore.setState({ user: { id: "someone-else" } as any });
	await save.flushUnsaved();
	expect(db.sent).toEqual([]);

	db.session = { user: { id: "me" } };
	stores.useUserStore.setState({ user: { id: "me" } as any });
	await save.flushUnsaved();
	expect(db.sent).toEqual([{ id: "a", patch: { currentHP: 1 } }]);
});

test("a GM viewing a sheet never saves to it", async () => {
	stores.useCharacterStore.setState({ viewOnly: true });
	save.queueCharacterSave("a", { currentHP: 0 });
	await vi.advanceTimersByTimeAsync(1000);
	expect(db.sent).toEqual([]);
});

test("a local edit doesn't undo another card's newer one", async () => {
	const { patchCharacter } = await import("../src/utilities/patchCharacter");
	const stale = { character: { id: "a", notes: "old", currentHP: 10 } };
	localStorage.setItem("character", JSON.stringify({ state: stale, version: 1 }));
	patchCharacter(stale, { notes: "new" });
	patchCharacter(stale, { currentHP: 4 });
	expect(JSON.parse(localStorage.getItem("character")!).state.character).toEqual({ id: "a", notes: "new", currentHP: 4 });
});
