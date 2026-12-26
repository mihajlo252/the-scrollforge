import React, { useState } from "react";
import { Frame } from "../../../components/Frame/Frame";
import { calculateModifiers, calculateProficiencyBonus, calculateSaves, calculateSkills } from "../../../utilities/calculateStats";
import { patchCharacter } from "../../../utilities/patchCharacter";
import { queueCharacterSave } from "../../../utilities/autosaveCharacter";
import { rollD20, useRollMode } from "../../../utilities/sheetRolls";
import { toast } from "../../../utilities/toasterSonner";
import styles from "./sheet.module.css";

type Ability = keyof SaveThrowsProficiency & keyof Values;

const ABILITIES: { key: Ability; label: string; name: string; skills: { key: keyof SkillProficiency; name: string }[] }[] = [
	{ key: "str", label: "STR", name: "Strength", skills: [{ key: "athletics", name: "Athletics" }] },
	{
		key: "dex",
		label: "DEX",
		name: "Dexterity",
		skills: [
			{ key: "acrobatics", name: "Acrobatics" },
			{ key: "sleightOfHand", name: "Sleight of Hand" },
			{ key: "stealth", name: "Stealth" },
		],
	},
	{ key: "con", label: "CON", name: "Constitution", skills: [] },
	{
		key: "int",
		label: "INT",
		name: "Intelligence",
		skills: [
			{ key: "arcana", name: "Arcana" },
			{ key: "history", name: "History" },
			{ key: "investigation", name: "Investigation" },
			{ key: "nature", name: "Nature" },
			{ key: "religion", name: "Religion" },
		],
	},
	{
		key: "wis",
		label: "WIS",
		name: "Wisdom",
		skills: [
			{ key: "animalHandling", name: "Animal Handling" },
			{ key: "insight", name: "Insight" },
			{ key: "medicine", name: "Medicine" },
			{ key: "perception", name: "Perception" },
			{ key: "survival", name: "Survival" },
		],
	},
	{
		key: "cha",
		label: "CHA",
		name: "Charisma",
		skills: [
			{ key: "deception", name: "Deception" },
			{ key: "intimidation", name: "Intimidation" },
			{ key: "performance", name: "Performance" },
			{ key: "persuasion", name: "Persuasion" },
		],
	},
];

const EXPERTISE_CLASSES = ["artificer", "bard", "ranger", "rogue", "wizard", "redacted"];

/** A save or skill. Tapping it changes proficiency, or rolls it while Roll is on. */
const CheckRow = ({
	name,
	rollName = name,
	mod,
	trained,
	save,
	rolling,
	onToggle,
	onRoll,
}: {
	name: string;
	rollName?: string;
	mod: string | number;
	trained: string;
	save?: boolean;
	rolling: boolean;
	onToggle: () => void;
	onRoll: () => void;
}) => (
	<button
		type="button"
		className={`${styles.checkRow} ${save ? styles.saveRow : ""} sf-roll ${rolling ? "sf-roll-ready" : ""}`}
		onClick={rolling ? onRoll : onToggle}
		aria-label={rolling ? `Roll ${rollName}, ${mod}` : `${rollName} ${mod}, ${trained || "not proficient"}. Change proficiency`}
		title={rolling ? `Roll ${rollName}` : "Change proficiency"}
	>
		<span className={`sf-skill-dot ${trained === "expert" ? "expert" : trained ? "prof" : ""}`} />
		<span className={styles.checkName}>{name}</span>
		<span className={`mono ${styles.checkMod}`}>{mod}</span>
	</button>
);

/** Every ability with its score, saving throw and the skills that use it. */
export const AbilitiesSkillsCard = ({
	character,
	onChange,
}: {
	character: Character;
	/** After an edit, so cards that work from these numbers can follow. */
	onChange?: () => void;
}) => {
	const { stats, characterProfile } = character;
	const rolling = useRollMode((s) => s.on);
	const proficiencyBonus = parseInt(calculateProficiencyBonus({ level: characterProfile.level }) || "0");

	const [scores, setScores] = useState<Values>(stats.primaryStats);
	const [skills, setSkills] = useState<SkillProficiency>(stats.skillProficiency);
	const [saves, setSaves] = useState<SaveThrowsProficiency>(stats.saveThrowsProficiency);

	const persist = (patch: Partial<Stats>) => {
		// Read the freshest copy so edits from the other combat cards aren't overwritten.
		const { state } = JSON.parse(localStorage.getItem("character")!);
		const next = { ...state.character.stats, ...patch };
		patchCharacter(state, { stats: next });
		queueCharacterSave(character.id, { stats: next });
		onChange?.();
	};

	const changeScore = (key: Ability, e: React.ChangeEvent<HTMLInputElement>) => {
		const value = parseInt(e.target.value) || 0;
		if (e.target.value.length > 2 || value > 30) {
			toast({ style: "bg-secondary text-white", message: "You've exceeded the limit!" });
			return;
		}
		if (e.target.value[0] === "0") e.target.value = e.target.value.slice(1);
		const primaryStats = { ...scores, [key]: value };
		setScores(primaryStats);
		persist({ primaryStats });
	};

	const toggleSkill = (key: keyof SkillProficiency) => {
		const current = skills?.[key];
		let next = "";
		if (!current) next = "proficient";
		else if (current === "proficient" && EXPERTISE_CLASSES.includes(characterProfile.class.toLowerCase())) next = "expert";
		const skillProficiency = { ...skills, [key]: next };
		setSkills(skillProficiency);
		persist({ skillProficiency });
	};

	const toggleSave = (key: Ability) => {
		const saveThrowsProficiency = { ...saves, [key]: !saves?.[key] };
		setSaves(saveThrowsProficiency);
		persist({ saveThrowsProficiency });
	};

	return (
		<Frame classes="card">
			<div className="card-hdr">
				<div className="card-title">Abilities &amp; Skills</div>
				<div className={styles.legend}>
					<span>
						<span className="sf-skill-dot prof" /> Proficient
					</span>
					<span>
						<span className="sf-skill-dot expert" /> Expertise
					</span>
				</div>
			</div>
			<div className={`card-body ${styles.abilityGrid}`}>
				{ABILITIES.map(({ key, label, name, skills: list }) => {
					const stat = scores[key];
					const mod = calculateModifiers({ stat });
					const save = calculateSaves({ stat, proficiencyBonus, proficiency: !!saves?.[key] });
					return (
						<section key={key} className={styles.abilityBlock} aria-label={name}>
							<div className="sf-ability">
								<div className="caps" style={{ color: "var(--gold-deep)" }}>
									{label}
								</div>
								<button type="button" className={`display sf-ability-mod sf-roll ${rolling ? "sf-roll-ready" : ""}`} disabled={!rolling} onClick={() => rollD20(character.id, `${name} check`, Number(mod))} title={rolling ? `Roll a ${name} check` : "Turn on Roll to roll this"}>
									{mod}
								</button>
								<input
									type="number"
									name={key}
									placeholder="0"
									className="sf-ability-val"
									value={stat ?? 0}
									onChange={(e) => changeScore(key, e)}
									aria-label={`${name} score`}
								/>
							</div>
							<div className={styles.checkList}>
								<CheckRow
									save
									rolling={rolling}
									name="Saving throw"
									rollName={`${name} save`}
									mod={save}
									trained={saves?.[key] ? "proficient" : ""}
									onToggle={() => toggleSave(key)}
									onRoll={() => rollD20(character.id, `${name} save`, Number(save))}
								/>
								{list.map((sk) => {
									const trained = skills?.[sk.key] ?? "";
									const skillMod = calculateSkills({ stat, proficiencyBonus, proficiency: trained });
									return (
										<CheckRow
											key={sk.key}
											rolling={rolling}
											name={sk.name}
											mod={skillMod}
											trained={trained}
											onToggle={() => toggleSkill(sk.key)}
											onRoll={() => rollD20(character.id, sk.name, Number(skillMod))}
										/>
									);
								})}
							</div>
						</section>
					);
				})}
			</div>
		</Frame>
	);
};
