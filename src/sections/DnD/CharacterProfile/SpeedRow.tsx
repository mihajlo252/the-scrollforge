import { useState } from "react";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import styles from "./sheet.module.css";

type SpeedKey = "walk" | "fly" | "swim" | "climb" | "burrow";

const SPEEDS: { key: SpeedKey; label: string }[] = [
	{ key: "walk", label: "Walk" },
	{ key: "fly", label: "Fly" },
	{ key: "swim", label: "Swim" },
	{ key: "climb", label: "Climb" },
	{ key: "burrow", label: "Burrow" },
];

/** Movement speeds in feet, stored in `stats.speeds`. Blank means none. */
export const SpeedRow = ({ character }: { character: Character }) => {
	const [speeds, setSpeeds] = useState<Speeds>(character.stats.speeds ?? {});

	const persist = (next: Speeds) => {
		setSpeeds(next);
		// Read the freshest copy so edits from the other combat cards aren't overwritten.
		const { state } = JSON.parse(localStorage.getItem("character")!);
		const stats = { ...state.character.stats, speeds: next };
		patchCharacter(state, { stats });
		queueCharacterSave(character.id, { stats });
	};

	const setSpeed = (key: SpeedKey, raw: string) => {
		const next = { ...speeds };
		const value = parseInt(raw.replace(/[^0-9]/g, ""));
		if (Number.isNaN(value)) delete next[key];
		else next[key] = value;
		// Hovering only means something with a flying speed.
		if (!next.fly) delete next.hover;
		persist(next);
	};

	return (
		<div className={styles.speeds} role="group" aria-label="Speed, in feet per turn">
			<div className={`caps ${styles.speedTitle}`}>Speed</div>
			<div className={styles.speedGrid}>
				{SPEEDS.map(({ key, label }) => (
					<div key={key} className="sf-minifield">
						<div className="sf-minifield-hd">
							<span className="caps">{label}</span>
						</div>
						<div className={styles.speedVal}>
							<input
								type="text"
								inputMode="numeric"
								className="sf-minifield-val"
								placeholder={key === "walk" ? "30" : "—"}
								value={speeds[key] ?? ""}
								onChange={(e) => setSpeed(key, e.target.value)}
								aria-label={`${label} speed in feet`}
							/>
							{speeds[key] !== undefined && <span className={styles.speedUnit}>ft</span>}
						</div>
					</div>
				))}
				<button
					type="button"
					className={`pill ${styles.speedHover}`}
					data-active={speeds.hover ? "true" : undefined}
					aria-pressed={!!speeds.hover}
					disabled={!speeds.fly}
					onClick={() => persist({ ...speeds, hover: !speeds.hover })}
					title={speeds.fly ? "Can hover while flying" : "Needs a flying speed"}
				>
					Hover
				</button>
			</div>
		</div>
	);
};
