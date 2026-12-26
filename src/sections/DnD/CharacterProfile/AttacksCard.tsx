import { Link } from "@tanstack/react-router";
import { Frame } from "../../../components/Frame/Frame";
import { parseBonus, parseDamage, signed } from "../../../utilities/diceNotation";
import { rollD20, rollDamage, useRollMode } from "../../../utilities/sheetRolls";
import styles from "./sheet.module.css";

/** The hero's attacks, ready to roll. They're edited on the Attacks tab. */
export const AttacksCard = ({ character }: { character: Character }) => {
	const attacks = character.descriptions?.attacks ?? [];
	const rolling = useRollMode((s) => s.on);
	return (
		<Frame classes={`card ${styles.attacksCard}`}>
			<div className="card-hdr">
				<div className="card-title">Attacks</div>
				{attacks.length > 0 && <span className="caps">{rolling ? "Tap to roll" : "Turn on Roll to use"}</span>}
			</div>
			<div className={`card-body ${styles.attackList}`}>
				{attacks.length === 0 && (
					<p className={styles.attackEmpty}>
						No attacks yet. Add them on the <Link to="/dnd/attacks">Attacks tab</Link>.
					</p>
				)}
				{attacks.map((a, i) => {
					const bonus = parseBonus(a.attack);
					const damage = parseDamage(a.damage);
					const text = (
						<>
							<span className={styles.attackBar} />
							<span className={styles.attackText}>
								<span className={styles.attackName}>{a.name}</span>
								<span className={styles.attackMeta}>{[a.type, a.range].filter(Boolean).join(" · ")}</span>
							</span>
							<span className={`mono ${styles.attackBonus}`}>{bonus === null ? a.attack : signed(bonus)}</span>
						</>
					);
					return (
						<div key={i} className={styles.attackRow}>
							{bonus === null ? (
								<div className={styles.attackMain}>{text}</div>
							) : (
								<button type="button" className={`${styles.attackMain} sf-roll ${rolling ? "sf-roll-ready" : ""}`} disabled={!rolling} onClick={() => rollD20(character.id, a.name, bonus)} title={`Roll to hit with ${a.name}`}>
									{text}
								</button>
							)}
							{damage ? (
								<button
									type="button"
									className={`button button-ghost ${styles.attackDamage} sf-roll ${rolling ? "sf-roll-ready" : ""}`}
									disabled={!rolling}
									onClick={() => rollDamage(character.id, `${a.name} damage`, damage)}
									title={`Roll ${a.name} damage`}
								>
									{a.damage}
								</button>
							) : (
								a.damage && <span className={styles.attackMeta}>{a.damage}</span>
							)}
						</div>
					);
				})}
			</div>
		</Frame>
	);
};
