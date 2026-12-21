import { useState } from "react";
import { Frame } from "../../../components/Frame/Frame";
import { Popup } from "../../../components/Popup/Popup";
import { Icon } from "../../../components/Primitives";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import styles from "./sheet.module.css";
import screens from "../../../routes/dnd/sheetScreens.module.css";

type GroupKey = "armor" | "weapons" | "tools" | "languages";

const GROUPS: { key: GroupKey; label: string; presets: string[]; other: string }[] = [
	{ key: "armor", label: "Armor", presets: ["Light", "Medium", "Heavy", "Shields"], other: "" },
	{ key: "weapons", label: "Weapons", presets: ["Simple", "Martial"], other: "e.g. Longsword, Hand Crossbow" },
	{
		key: "tools",
		label: "Tools",
		presets: [
			"Thieves' Tools",
			"Herbalism Kit",
			"Disguise Kit",
			"Forgery Kit",
			"Poisoner's Kit",
			"Navigator's Tools",
			"Alchemist's Supplies",
			"Smith's Tools",
			"Tinker's Tools",
			"Cook's Utensils",
			"Gaming Set",
			"Musical Instrument",
			"Vehicles (Land)",
			"Vehicles (Water)",
		],
		other: "e.g. Lute, Dragonchess Set",
	},
	{
		key: "languages",
		label: "Languages",
		presets: [
			"Common",
			"Common Sign Language",
			"Draconic",
			"Dwarvish",
			"Elvish",
			"Giant",
			"Gnomish",
			"Goblin",
			"Halfling",
			"Orc",
			"Abyssal",
			"Celestial",
			"Deep Speech",
			"Druidic",
			"Infernal",
			"Primordial",
			"Sylvan",
			"Thieves' Cant",
			"Undercommon",
		],
		other: "e.g. Aquan, a regional dialect",
	},
];

type Training = Record<GroupKey, string[]>;

const read = (stats: Stats): Training => ({
	armor: stats.proficiencies?.armor ?? [],
	weapons: stats.proficiencies?.weapons ?? [],
	tools: stats.proficiencies?.tools ?? [],
	languages: stats.languages ?? [],
});

/** Armor, weapon and tool proficiencies plus languages, stored in `stats.proficiencies` and `stats.languages`. */
export const ProficienciesCard = ({ character }: { character: Character }) => {
	const [training, setTraining] = useState<Training>(read(character.stats));
	const [editing, setEditing] = useState(false);
	const [drafts, setDrafts] = useState<Record<GroupKey, string>>({ armor: "", weapons: "", tools: "", languages: "" });

	const persist = (next: Training) => {
		setTraining(next);
		// Read the freshest copy so edits from the other combat cards aren't overwritten.
		const { state } = JSON.parse(localStorage.getItem("character")!);
		const stats = {
			...state.character.stats,
			proficiencies: { armor: next.armor, weapons: next.weapons, tools: next.tools },
			languages: next.languages,
		};
		patchCharacter(state, { stats });
		queueCharacterSave(character.id, { stats });
	};

	const toggle = (key: GroupKey, item: string) => {
		const cur = training[key];
		persist({ ...training, [key]: cur.includes(item) ? cur.filter((i) => i !== item) : [...cur, item] });
	};

	const addOther = (key: GroupKey) => {
		const item = drafts[key].trim();
		setDrafts({ ...drafts, [key]: "" });
		if (!item || training[key].some((i) => i.toLowerCase() === item.toLowerCase())) return;
		persist({ ...training, [key]: [...training[key], item] });
	};

	const filled = GROUPS.filter((g) => training[g.key].length > 0);

	return (
		<Frame classes="card">
			<div className="card-hdr">
				<div className="card-title">Proficiencies &amp; Languages</div>
				<button type="button" className="sf-icon-btn" style={{ width: 28, height: 28 }} onClick={() => setEditing(true)} aria-label="Edit proficiencies and languages">
					<Icon name="edit" size={12} />
				</button>
			</div>
			<div className={`card-body ${styles.profList}`}>
				{filled.length === 0 && (
					<div className="sf-resource-note">
						<Icon name="book" size={12} /> No proficiencies or languages yet. Use the edit button to add them.
					</div>
				)}
				{filled.map((g) => (
					<div key={g.key} className={styles.defGroup}>
						<span className="caps">{g.label}</span>
						<div className={styles.defChips}>
							{training[g.key].map((i) => (
								<span key={i} className="chip chip-gold">
									{i}
								</span>
							))}
						</div>
					</div>
				))}
			</div>

			<Popup closerFunc={setEditing} toggle={editing}>
				<Frame classes={`${screens.addFrame} ${screens.slotsPopup}`}>
					<h3 className="card-title">Proficiencies &amp; Languages</h3>
					<div className={`${styles.defEdit} ${screens.scrollArea}`}>
						{GROUPS.map((g) => {
							// Custom entries show as pills next to the presets so they can be removed the same way.
							const options = [...g.presets, ...training[g.key].filter((i) => !g.presets.includes(i))];
							return (
								<div key={g.key} className={styles.defGroup}>
									<span className="caps">{g.label}</span>
									<div className={styles.defChips}>
										{options.map((o) => (
											<button key={o} type="button" className="pill" data-active={training[g.key].includes(o) ? "true" : undefined} onClick={() => toggle(g.key, o)}>
												{o}
											</button>
										))}
									</div>
									{g.other && (
										<form
											className={styles.profAdd}
											onSubmit={(e) => {
												e.preventDefault();
												addOther(g.key);
											}}
										>
											<input
												className="input"
												placeholder={`Other ${g.label.toLowerCase()} (${g.other})`}
												value={drafts[g.key]}
												onChange={(e) => setDrafts({ ...drafts, [g.key]: e.target.value })}
												aria-label={`Add other ${g.label.toLowerCase()}`}
											/>
											<button type="submit" className="button" disabled={!drafts[g.key].trim()}>
												Add
											</button>
										</form>
									)}
								</div>
							);
						})}
					</div>
					<button type="button" className="button button-primary" onClick={() => setEditing(false)}>
						Done
					</button>
				</Frame>
			</Popup>
		</Frame>
	);
};
