import { supabase } from "../supabase/supabase";
import { allUnsavedPatches, withUnsaved } from "./unsavedChanges";

export const getData = async (table: string, id: string) => {
    // Edits waiting now may be saved while this request is under way, after the
    // database has already read the old row, so remember them from the start.
    const waiting = table === "characters" ? allUnsavedPatches() : undefined;
    const { data, error } = await supabase.from(table).select().eq("profileID", id);
    if (error) {
        throw error;
    }
    return waiting ? withUnsaved(data, waiting) : data;
}
