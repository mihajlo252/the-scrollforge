import { flushUnsaved, useSaveStatus } from "../../utilities/autosaveCharacter";
import styles from "./SaveStatus.module.css";

/** Stays on screen for as long as edits are waiting to reach the database. */
export const SaveStatus = () => {
	const { failing, retrying } = useSaveStatus();
	if (!failing) return null;
	return (
		<div className={styles.pill} role="status">
			<span>Changes not saved yet. They're kept on this device.</span>
			<button type="button" className={styles.retry} onClick={() => void flushUnsaved()} disabled={retrying}>
				{retrying ? "Saving…" : "Try now"}
			</button>
		</div>
	);
};
