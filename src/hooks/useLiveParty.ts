import { useEffect, useRef } from "react";
import { getCampaignRoster, getPartyVitals, type PartyVitals } from "../utilities/campaigns";

const POLL_MS = 5000;

/** Keeps a GM's campaign page current: re-reads the roster and the party's
 *  vitals every few seconds while the page is visible, and once on return.
 *
 *  Bump `version.current` whenever the page changes the roster itself: an answer
 *  that was already on its way then is dropped instead of undoing the change. */
export const useLiveParty = ({
	campaignID,
	enabled,
	version,
	onUpdate,
}: {
	campaignID?: string;
	enabled: boolean;
	version: React.RefObject<number>;
	onUpdate: (rows: CampaignCharacter[], vitals: PartyVitals[]) => void;
}) => {
	const handler = useRef(onUpdate);
	handler.current = onUpdate;

	useEffect(() => {
		if (!enabled || !campaignID) return;
		let stopped = false;
		let busy = false;
		const poll = async () => {
			if (busy || document.visibilityState === "hidden") return;
			busy = true;
			const startedAt = version.current;
			try {
				const rows = await getCampaignRoster(campaignID);
				const vitals = await getPartyVitals(rows.map((r) => r.characterID));
				if (!stopped && version.current === startedAt) handler.current(rows, vitals);
			} catch (err) {
				console.error("Couldn't refresh the party", err); // the next round tries again
			} finally {
				busy = false;
			}
		};
		const timer = window.setInterval(poll, POLL_MS);
		document.addEventListener("visibilitychange", poll);
		return () => {
			stopped = true;
			window.clearInterval(timer);
			document.removeEventListener("visibilitychange", poll);
		};
	}, [campaignID, enabled, version]);
};
