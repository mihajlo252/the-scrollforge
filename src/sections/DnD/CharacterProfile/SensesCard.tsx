import { Frame } from "../../../components/Frame/Frame";
import { calculatePassivePerception, calculateProficiencyBonus } from "../../../utilities/calculateStats";
import styles from "./sheet.module.css";

/** Passive scores and the proficiency bonus, worked out from the other cards. */
export const SensesCard = ({ character }: { character: Character }) => {
	const { primaryStats, skillProficiency } = character.stats;
	const proficiencyBonus = parseInt(calculateProficiencyBonus({ level: character.characterProfile.level }) || "0");
	const passive = (stat: number, proficiency?: string) => calculatePassivePerception({ stat, proficiencyBonus, proficiency: proficiency ?? "" });

	const senses = [
		{ label: "Perception", value: passive(primaryStats.wis, skillProficiency?.perception) },
		{ label: "Investigation", value: passive(primaryStats.int, skillProficiency?.investigation) },
		{ label: "Insight", value: passive(primaryStats.wis, skillProficiency?.insight) },
		{ label: "Prof. bonus", value: `+${proficiencyBonus}` },
	];

	return (
		<Frame classes="card">
			<div className="card-hdr">
				<div className="card-title">Senses</div>
				<span className="caps">Passive</span>
			</div>
			<div className={`card-body ${styles.senses}`}>
				{senses.map((s) => (
					<div key={s.label} className="sf-minifield">
						<div className="sf-minifield-hd">
							<span className="caps">{s.label}</span>
						</div>
						<div className="sf-minifield-val">{s.value}</div>
					</div>
				))}
			</div>
		</Frame>
	);
};
