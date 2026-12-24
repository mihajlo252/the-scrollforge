import { supabase } from "../supabase/supabase";
import { flushUnsaved } from "./autosaveCharacter";
import { clearStorageKeepingUnsaved } from "./unsavedChanges";

export const signOut = async () => {
    // Send what's still waiting while there is a session, but don't hang on a
    // bad connection: whatever is left goes out at the next sign-in.
    await Promise.race([flushUnsaved(), new Promise((resolve) => setTimeout(resolve, 4000))]);
    const { error } = await supabase.auth.signOut();
    clearStorageKeepingUnsaved();
    if (error) {
        throw error;
    }
};
