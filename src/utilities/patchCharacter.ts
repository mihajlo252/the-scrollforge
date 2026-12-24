import { useCharacterStore } from "../zustand/stores";

// Shared localStorage patch for the active character: writes the merged
// character back to the "character" key so the next route read sees the latest
// state immediately (queueCharacterSave handles the Supabase write).
//
// The patch goes on top of what is stored NOW, not the caller's `state`, which
// may date from an earlier render and would undo another card's edit.
export const patchCharacter = (state: any, patch: Record<string, any>) => {
	// Read-only guard: don't mutate the persisted character while a GM is
	// viewing another player's sheet.
	if (useCharacterStore.getState().viewOnly) return;
	const live = JSON.parse(localStorage.getItem("character") ?? "{}").state;
	const base = live?.character?.id === state.character.id ? live : state;
	localStorage.setItem(
		"character",
		JSON.stringify({ state: { ...base, character: { ...base.character, ...patch } }, version: 1 }),
	);
};
