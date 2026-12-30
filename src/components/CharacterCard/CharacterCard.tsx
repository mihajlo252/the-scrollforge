import { useRouter } from "@tanstack/react-router";
import { Avatar } from "../Avatar/Avatar";
import { HPBar, Icon } from "../Primitives";
import { heroHP } from "../../utilities/heroHP";
import styles from "./CharacterCard.module.css";

// The character card of the Profile grid. `onDelete` is optional — omit it to
// hide the delete button. (A campaign's party has its own small PartyMember.)
export const CharacterCard = ({
	character,
	onEnter,
	onDelete,
}: {
	character: Character | DaggerheartCharacter;
	onEnter: (char: Character | DaggerheartCharacter) => void;
	onDelete?: (char: Character | DaggerheartCharacter) => void;
}) => {
	const router = useRouter();
	const preload = () => router.preloadRoute({ to: "/" + character.gamemode + "/character/" }).catch(() => {});
	const isDnd = character.gamemode === "dnd";
	const profile: any = character.characterProfile;
	const name = profile?.name ?? (character as any).name;
	const level = profile?.level;

	const lineage = isDnd
		? [profile?.race, profile?.subrace].filter(Boolean).join(" ")
		: [profile?.ancestry, profile?.community].filter(Boolean).join(" ");
	const job = [profile?.class, profile?.subclass].filter(Boolean).join(" ");

	const hp = heroHP(character);

	return (
		<article className={`frame hoverable ${styles.card}`} onMouseEnter={preload} onFocus={preload}>
			<span className="frame-corner tl" />
			<span className="frame-corner tr" />
			<span className="frame-corner bl" />
			<span className="frame-corner br" />

			<div className={styles.portrait} onClick={() => onEnter(character)}>
				<Avatar characterClass={profile?.class ?? ""} gameMode={character.gamemode} />
				<span className={`chip ${isDnd ? "chip-gold" : "chip-arcane"} ${styles.sysChip}`}>
					{isDnd ? "D&D" : "Daggerheart"}
				</span>
			</div>

			<div className={styles.cardBody}>
				<div className={styles.cardHead}>
					<span className="display" style={{ fontSize: "1.5rem", lineHeight: 1.05 }}>
						{name}
					</span>
					{level != null && (
						<span className="mono" style={{ color: "var(--gold-2)", fontSize: "0.85rem" }}>
							LV <span style={{ fontSize: "1.15rem" }}>{level}</span>
						</span>
					)}
				</div>
				<div className={styles.meta}>
					{lineage && <div>{lineage}</div>}
					{job && <div className={styles.metaSub}>{job}</div>}
				</div>

				{hp && (
					<div className={styles.hpBlock}>
						<div className={styles.hpRow}>
							<span className="caps">Hit Points</span>
							<span className="mono" style={{ color: "var(--text)" }}>
								{hp.cur} / {hp.max}
							</span>
						</div>
						<HPBar cur={hp.cur} max={hp.max} temp={0} />
					</div>
				)}

				<div className={styles.actions}>
					<button className="button stretch" onClick={() => onEnter(character)}>
						Open Scroll
					</button>
					{onDelete && (
						<button className={`button button-secondary ${styles.delete}`} onClick={() => onDelete(character)}>
							<Icon name="trash" size={14} />
						</button>
					)}
				</div>
			</div>
		</article>
	);
};
