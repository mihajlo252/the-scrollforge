/* Character edits the database hasn't confirmed yet, kept in localStorage so
 * they survive a failed save, a reload or a closed tab. autosaveCharacter sends
 * them; getData lays them over whatever the database returns, so an older copy
 * never hides them.
 *
 * Every read and write goes through localStorage (nothing is cached in memory),
 * so two open tabs can't overwrite each other's entries. */

const KEY = "unsaved-characters";

/** `rev` tells a newer edit apart from the one a finished save was carrying. */
type Entry = { user: string | null; columns: Record<string, { value: unknown; rev: string }> };
type Unsaved = Record<string, Entry>;

export type Snapshot = { patch: Record<string, unknown>; revs: Record<string, string> };

const read = (): Unsaved => {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
	} catch {
		return {};
	}
};

const write = (all: Unsaved) => {
	if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all));
	else localStorage.removeItem(KEY);
};

let counter = 0;
const nextRev = () => `${Date.now()}-${counter++}-${Math.random().toString(36).slice(2, 7)}`;

export const recordUnsaved = (id: string, user: string | null, patch: Record<string, unknown>) => {
	const all = read();
	const columns = { ...all[id]?.columns };
	for (const [key, value] of Object.entries(patch)) columns[key] = { value, rev: nextRev() };
	all[id] = { user, columns };
	write(all);
};

/** Characters with unsent edits that belong to this user. */
export const unsavedIds = (user: string | null): string[] =>
	Object.entries(read())
		.filter(([, e]) => e.user === user)
		.map(([id]) => id);

export const snapshotUnsaved = (id: string): Snapshot | null => {
	const entry = read()[id];
	if (!entry) return null;
	const cols = Object.entries(entry.columns);
	return {
		patch: Object.fromEntries(cols.map(([k, c]) => [k, c.value])),
		revs: Object.fromEntries(cols.map(([k, c]) => [k, c.rev])),
	};
};

/** Drops the columns a save delivered, keeping any edited again meanwhile. */
export const confirmSaved = (id: string, revs: Record<string, string>) => {
	const all = read();
	const entry = all[id];
	if (!entry) return;
	for (const [key, rev] of Object.entries(revs)) {
		if (entry.columns[key]?.rev === rev) delete entry.columns[key];
	}
	if (!Object.keys(entry.columns).length) delete all[id];
	write(all);
};

/** Lays unsent edits over rows that came from the database. */
export const withUnsaved = <T extends { id: string }>(rows: T[], extra?: Record<string, Record<string, unknown>>): T[] =>
	rows.map((row) => {
		const patch = { ...extra?.[row.id], ...snapshotUnsaved(row.id)?.patch };
		return Object.keys(patch).length ? { ...row, ...patch } : row;
	});

export const allUnsavedPatches = (): Record<string, Record<string, unknown>> =>
	Object.fromEntries(Object.keys(read()).map((id) => [id, snapshotUnsaved(id)?.patch ?? {}]));

/** Empties localStorage but keeps unsent edits, for signing out while offline. */
export const clearStorageKeepingUnsaved = () => {
	const all = read();
	localStorage.clear();
	write(all);
};
