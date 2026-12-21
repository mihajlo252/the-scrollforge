import { useState } from "react";
import { Frame } from "../../../components/Frame/Frame";
import { Icon } from "../../../components/Primitives";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import styles from "./sheet.module.css";

type SpeedKey = "walk" | "fly" | "swim" | "climb" | "burrow";

const SPEEDS: { key: SpeedKey; label: string }[] = [
	{ key: "walk", label: "Walking" },
	{ key: "fly", label: "Flying" },
	{ key: "swim", label: "Swimming" },
	{ key: "climb", label: "Climbing" },
	{ key: "burrow", label: "Burrowing" },
];

/** Movement speeds in feet, stored in `stats.speeds`. Blank means none. */
export const SpeedsCard = ({ character }: { character: Character }) => {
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
		<Frame classes="card">
			<div className="card-hdr">
				<div className="card-title">Speed</div>
				<span className="caps">Feet per turn</span>
			</div>
			<div className="card-body">
				<div className={styles.speedGrid}>
					{SPEEDS.map(({ key, label }) => (
						<div key={key} className={`sf-minifield ${key === "walk" ? styles.speedMain : ""}`}>
							<div className="sf-minifield-hd">
								{key === "walk" && <Icon name="fwd" size={11} />}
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
						disabled={!speeds.fly}
						onClick={() => persist({ ...speeds, hover: !speeds.hover })}
						title={speeds.fly ? "Can hover while flying" : "Needs a flying speed"}
					>
						Hover
					</button>
				</div>
				<div className="sf-resource-note">
					<Icon name="help" size={12} /> Leave a speed blank if the character doesn't have it.
				</div>
			</div>
		</Frame>
	);
};
