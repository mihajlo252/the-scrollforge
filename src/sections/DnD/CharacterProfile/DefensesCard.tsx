import { useState } from "react";
import { Frame } from "../../../components/Frame/Frame";
import { Popup } from "../../../components/Popup/Popup";
import { Icon } from "../../../components/Primitives";
import { calculatePassivePerception, calculateProficiencyBonus } from "../../../utilities/calculateStats";
import { Capitalize } from "../../../utilities/capitalize";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import styles from "./sheet.module.css";
import screens from "../../../routes/dnd/sheetScreens.module.css";

const DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
// Disease isn't a 5e condition, but immunity to it is a common trait (Divine Health, Purity of Body).
const CONDITIONS = ["blinded", "charmed", "deafened", "disease", "exhaustion", "frightened", "grappled", "incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];

const GROUPS: { key: keyof Defenses; label: string; options: string[] }[] = [
	{ key: "resistances", label: "Resistances", options: DAMAGE_TYPES },
	{ key: "immunities", label: "Damage Immunities", options: DAMAGE_TYPES },
	{ key: "vulnerabilities", label: "Vulnerabilities", options: DAMAGE_TYPES },
	{ key: "conditionImmunities", label: "Condition Immunities", options: CONDITIONS },
];

export const DefensesCard = ({ character }: { character: Character }) => {
	const {
		characterProfile: { level },
		stats: {
			primaryStats: { wis, int },
			skillProficiency: { perception, investigation, insight },
		},
	} = character;
	const proficiencyBonus = parseInt(calculateProficiencyBonus({ level }) || "0");
	const [defenses, setDefenses] = useState<Defenses>(character.stats.defenses ?? {});
	const [editing, setEditing] = useState(false);

	const rows = [
		{ label: "Passive Perception", value: calculatePassivePerception({ stat: wis, proficiencyBonus, proficiency: perception }) },
		{ label: "Passive Investigation", value: calculatePassivePerception({ stat: int, proficiencyBonus, proficiency: investigation }) },
		{ label: "Passive Insight", value: calculatePassivePerception({ stat: wis, proficiencyBonus, proficiency: insight }) },
		{ label: "Proficiency", value: `+${proficiencyBonus}` },
	];

	// Stored in `stats.defenses`; read the freshest copy so other cards' edits survive.
	const toggle = (key: keyof Defenses, option: string) => {
		const cur = defenses[key] ?? [];
		const next = { ...defenses, [key]: cur.includes(option) ? cur.filter((o) => o !== option) : [...cur, option] };
		setDefenses(next);
		const { state } = JSON.parse(localStorage.getItem("character")!);
		const stats = { ...state.character.stats, defenses: next };
		patchCharacter(state, { stats });
		queueCharacterSave(character.id, { stats });
	};

	const filled = GROUPS.filter((g) => (defenses[g.key] ?? []).length > 0);

	return (
		<Frame classes="card">
			<div className="card-hdr">
				<div className="card-title">Senses &amp; Defenses</div>
				<button type="button" className="sf-icon-btn" style={{ width: 28, height: 28 }} onClick={() => setEditing(true)} aria-label="Edit resistances and immunities">
					<Icon name="edit" size={12} />
				</button>
			</div>
			<div className={`card-body ${styles.kvList}`}>
				{rows.map((r) => (
					<div key={r.label} className={styles.kv}>
						<span className="caps">{r.label}</span>
						<span className={styles.kvVal}>{r.value}</span>
					</div>
				))}
				<div className={styles.defList}>
					{filled.length === 0 && (
						<div className="sf-resource-note">
							<Icon name="shield" size={12} /> No resistances or immunities. Use the edit button to add them.
						</div>
					)}
					{filled.map((g) => (
						<div key={g.key} className={styles.defGroup}>
							<span className="caps">{g.label}</span>
							<div className={styles.defChips}>
								{(defenses[g.key] ?? []).map((o) => (
									<span key={o} className={`chip ${g.key === "vulnerabilities" ? "chip-ember" : "chip-gold"}`}>
										{Capitalize(o)}
									</span>
								))}
							</div>
						</div>
					))}
				</div>
			</div>

			<Popup closerFunc={setEditing} toggle={editing}>
				<Frame classes={`${screens.addFrame} ${screens.slotsPopup}`}>
					<h3 className="card-title">Resistances &amp; Immunities</h3>
					<div className={`${styles.defEdit} ${screens.scrollArea}`}>
						{GROUPS.map((g) => (
							<div key={g.key} className={styles.defGroup}>
								<span className="caps">{g.label}</span>
								<div className={styles.defChips}>
									{g.options.map((o) => (
										<button key={o} type="button" className="pill" data-active={(defenses[g.key] ?? []).includes(o) ? "true" : undefined} onClick={() => toggle(g.key, o)}>
											{Capitalize(o)}
										</button>
									))}
								</div>
							</div>
						))}
					</div>
					<button type="button" className="button button-primary" onClick={() => setEditing(false)}>
						Done
					</button>
				</Frame>
			</Popup>
		</Frame>
	);
};
