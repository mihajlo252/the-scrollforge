import { combinedModifiers } from "../../utilities/daggerheart";
import styles from "../../routeStyles/campaigns.module.css";

type Stat = { label: string; value: string; alert?: boolean };

const dndStats = (c: Character): Stat[] => {
	const { ac, tempHP, deathSaves } = c.stats ?? {};
	const list: Stat[] = [{ label: "AC", value: String(ac || "–") }];
	if (tempHP) list.push({ label: "Temp HP", value: String(tempHP) });
	const down = (c.currentHP ?? 0) <= 0 && (c.stats?.maxHP ?? 0) > 0;
	if (down) list.push({ label: "Death saves", value: `${deathSaves?.succ ?? 0} ✓ ${deathSaves?.fail ?? 0} ✗`, alert: true });
	return list;
};

const daggerheartStats = (c: DaggerheartCharacter): Stat[] => {
	const v = c.dhVitals;
	if (!v) return [];
	const armor = Math.max(0, v.armorSlots.total + combinedModifiers(c).armorScore);
	return [
		{ label: "Stress", value: `${v.stress.marked}/${v.stress.total}`, alert: v.stress.marked >= v.stress.total },
		{ label: "Hope", value: `${v.hope.marked}/${v.hope.total}` },
		{ label: "Armor", value: `${Math.min(v.armorSlots.marked, armor)}/${armor}` },
		...(v.conditions?.length ? [{ label: "Conditions", value: v.conditions.join(", "), alert: true }] : []),
	];
};

/** The numbers a GM watches during play, under the HP bar on a party card. */
export const HeroVitals = ({ character }: { character: Character | DaggerheartCharacter }) => {
	const stats = character.gamemode === "dnd" ? dndStats(character as Character) : daggerheartStats(character as DaggerheartCharacter);
	if (!stats.length) return null;
	return (
		<dl className={styles.vitals}>
			{stats.map((s) => (
				<div key={s.label} data-alert={s.alert ? "" : undefined}>
					<dt>{s.label}</dt>
					<dd className="mono">{s.value}</dd>
				</div>
			))}
		</dl>
	);
};
