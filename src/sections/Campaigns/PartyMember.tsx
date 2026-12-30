import { useId, useState } from "react";
import { HPBar, Icon } from "../../components/Primitives";
import { heroHP } from "../../utilities/heroHP";
import { HeroAvatar, heroSummary } from "./CampaignParts";
import { HeroVitals } from "./HeroVitals";
import styles from "../../routeStyles/campaigns.module.css";

/* One hero of the party, as a small card: name, class and HP. The GM opens the
 * sheet by selecting it, and unfolds the rest with the arrow. */
export const PartyMember = ({
	character,
	mine,
	onOpen,
	onRemove,
}: {
	character: Character | DaggerheartCharacter;
	mine: boolean;
	/** GM only: opens the sheet. */
	onOpen?: () => void;
	/** GM only. */
	onRemove?: () => void;
}) => {
	const [more, setMore] = useState(false);
	const moreId = useId();
	const s = heroSummary(character);
	const hp = heroHP(character);

	const main = (
		<>
			<HeroAvatar id={character.id} character={character} size={42} />
			<span className={styles.memberText}>
				<span className={styles.memberTop}>
					<span className={`display ${styles.memberName}`}>{s.name}</span>
					{s.level != null && <span className={`mono ${styles.memberLv}`}>LV {s.level}</span>}
					{mine && <span className={`caps ${styles.you}`}>Yours</span>}
				</span>
				<span className={styles.memberJob}>{s.job || s.lineage}</span>
				{hp && (
					<span className={styles.memberHP}>
						<HPBar cur={hp.cur} max={hp.max} temp={0} />
						<span className="mono" aria-label={`${hp.cur} of ${hp.max} hit points`}>
							{hp.cur}/{hp.max}
						</span>
					</span>
				)}
			</span>
		</>
	);

	return (
		<article className={styles.member} data-gm={onOpen ? "" : undefined}>
			<div className={styles.memberRow}>
				{onOpen ? (
					<button type="button" className={styles.memberMain} onClick={onOpen} title={`Open ${s.name}'s sheet`}>
						{main}
					</button>
				) : (
					<div className={styles.memberMain}>{main}</div>
				)}
				{onOpen && (
					<button
						type="button"
						className={`sf-icon-btn ${styles.memberMore}`}
						data-open={more ? "" : undefined}
						aria-label={`More about ${s.name}`}
						aria-expanded={more}
						aria-controls={moreId}
						onClick={() => setMore(!more)}
					>
						<Icon name="fwd" size={14} />
					</button>
				)}
			</div>
			{onOpen && more && (
				<div id={moreId} className={styles.memberBody}>
					{s.lineage && <span className={styles.memberJob}>{s.lineage}</span>}
					<HeroVitals character={character} />
					<div className={styles.memberActions}>
						<button type="button" className={`button ${styles.btnSm}`} onClick={onOpen}>
							<Icon name="eye" size={13} />
							View Scroll
						</button>
						<button type="button" className={styles.quiet} onClick={onRemove}>
							Remove from campaign
						</button>
					</div>
				</div>
			)}
		</article>
	);
};
