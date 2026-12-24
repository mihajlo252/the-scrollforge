import { create } from "zustand";
import { supabase } from "../supabase/supabase";
import { toast } from "./toasterSonner";
import { useCharacterStore, useCharactersStore, useUserStore } from "../zustand/stores";
import { confirmSaved, recordUnsaved, snapshotUnsaved, unsavedIds } from "./unsavedChanges";

/* Debounced Supabase autosave for character edits. Every edit already lands in
 * localStorage synchronously (patchCharacter). This queue batches the remote
 * writes, so a burst of clicks becomes one update, and holds on to each edit
 * (see unsavedChanges) until the database confirms it: a failed save is retried
 * with growing pauses, when the connection returns, and the next time the app
 * opens. Patches are merged per character by top-level column, which is safe
 * because callers always send whole column values (stats, dhVitals, …). */

const DEBOUNCE_MS = 1000;
const TIMEOUT_MS = 15_000;
const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 60_000;

/** True while the latest save attempt has failed and edits are waiting. */
export const useSaveStatus = create<{ failing: boolean; retrying: boolean }>(() => ({ failing: false, retrying: false }));

const debounce = new Map<string, number>();
const inFlight = new Map<string, Promise<void>>();
let retryTimer = 0;
let retryDelay = RETRY_MIN_MS;

const currentUser = () => useUserStore.getState().user?.id ?? null;

type Outcome = "saved" | "gone" | "rejected" | "failed";

const send = async (id: string, patch: Record<string, unknown>): Promise<Outcome> => {
	const abort = new AbortController();
	const timer = window.setTimeout(() => abort.abort(), TIMEOUT_MS);
	try {
		const { data: auth } = await supabase.auth.getSession();
		// Without the owner's session an update quietly matches no rows.
		if (!auth.session || auth.session.user.id !== currentUser()) return "failed";
		const { data, error, status } = await supabase.from("characters").update(patch).eq("id", id).select("id").abortSignal(abort.signal);
		if (error) {
			console.error(error);
			return status === 400 || status === 404 || status === 409 || status === 422 ? "rejected" : "failed";
		}
		return data?.length ? "saved" : "gone";
	} catch (err) {
		console.error(err);
		return "failed";
	} finally {
		window.clearTimeout(timer);
	}
};

const attempt = async (id: string): Promise<boolean> => {
	const snap = snapshotUnsaved(id);
	if (!snap) return true;
	const outcome = await send(id, snap.patch);
	if (outcome === "saved" || outcome === "gone") {
		// "gone": the character was deleted, so there is nothing left to save to.
		confirmSaved(id, snap.revs);
		return true;
	}
	// The database refused the update itself. Save column by column, so one bad
	// column (say, a missing migration) can't hold back all the others.
	const columns = Object.keys(snap.patch);
	if (outcome === "rejected" && columns.length > 1) {
		let all = true;
		for (const key of columns) {
			if ((await send(id, { [key]: snap.patch[key] })) === "saved") confirmSaved(id, { [key]: snap.revs[key] });
			else all = false;
		}
		return all;
	}
	return false;
};

const settle = (ok: boolean) => {
	const wasFailing = useSaveStatus.getState().failing;
	if (!ok) {
		if (!wasFailing) toast({ style: "", message: "Couldn't save. Your changes are kept on this device and will be sent again." });
		useSaveStatus.setState({ failing: true });
		window.clearTimeout(retryTimer);
		retryTimer = window.setTimeout(() => void flushUnsaved(), retryDelay);
		retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
		return;
	}
	if (wasFailing && unsavedIds(currentUser()).length) return; // another character is still waiting
	window.clearTimeout(retryTimer);
	retryDelay = RETRY_MIN_MS;
	useSaveStatus.setState({ failing: false });
	toast({ style: "", message: "Character saved" });
};

/** One save at a time per character, so an older one can't land last. */
const flush = (id: string): Promise<void> => {
	window.clearTimeout(debounce.get(id));
	debounce.delete(id);
	const running = inFlight.get(id);
	if (running) return running.then(() => (snapshotUnsaved(id) && !useSaveStatus.getState().failing ? flush(id) : undefined));
	if (!snapshotUnsaved(id)) return Promise.resolve();
	const run = attempt(id).then((ok) => {
		inFlight.delete(id);
		settle(ok);
	});
	inFlight.set(id, run);
	return run;
};

/** Sends everything still waiting for the signed-in user. */
export const flushUnsaved = async () => {
	const ids = unsavedIds(currentUser());
	if (!ids.length) {
		useSaveStatus.setState({ failing: false });
		return;
	}
	useSaveStatus.setState({ retrying: true });
	await Promise.all(ids.map(flush));
	useSaveStatus.setState({ retrying: false });
};

export const queueCharacterSave = (id: string, patch: Record<string, any>) => {
	// Read-only guard: a GM viewing another player's character must never write
	// to it through the normal autosave path. (The GM's inventory-add uses its
	// own un-gated write.)
	if (useCharacterStore.getState().viewOnly) return;
	recordUnsaved(id, currentUser(), patch);
	// The profile page opens characters from this list, so keep it current too.
	useCharactersStore.setState((s) => ({
		characters: (s.characters as any[]).map((c) => (c.id === id ? { ...c, ...patch } : c)),
	}));
	window.clearTimeout(debounce.get(id));
	debounce.set(id, window.setTimeout(() => void flush(id), DEBOUNCE_MS));
};

/* Leaving the page sends pending writes immediately. If the browser cuts them
 * off, they are still on record and go out when the app next opens. */
window.addEventListener("pagehide", () => void flushUnsaved());
document.addEventListener("visibilitychange", () => void flushUnsaved());
window.addEventListener("online", () => void flushUnsaved());
// Leftovers from an earlier visit go out once there is a session. Deferred,
// because Supabase calls made inside this callback would wait on themselves.
supabase.auth.onAuthStateChange((event) => {
	if (event === "INITIAL_SESSION" || event === "SIGNED_IN") window.setTimeout(() => void flushUnsaved(), 0);
});
