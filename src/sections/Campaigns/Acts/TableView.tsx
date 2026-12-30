import { useEffect, useState } from "react";
import { Icon } from "../../../components/Primitives";
import { prepareDice, throwDice } from "../../../utilities/dice";
import styles from "./Acts.module.css";

// The dice there are 3D models of.
const REAL_DICE = [4, 6, 8, 10, 12, 20, 100];

/* A table as it reads on the page. The GM can roll on a rollable one, which
 * lights up the row that came up. */
export const TableView = ({ module, isDM }: { module: TableModule; isDM: boolean }) => {
	const { columns, rows } = module;
	const [rolling, setRolling] = useState(false);
	const [picked, setPicked] = useState<string | null>(null);
	const canRoll = isDM && module.rollable && rows.length > 1;
	const real = REAL_DICE.includes(rows.length);

	useEffect(() => {
		if (canRoll && real) prepareDice();
	}, [canRoll, real]);

	if (!rows.length) return <p className={styles.empty}>This table has no rows yet.</p>;

	const roll = async () => {
		setPicked(null);
		setRolling(true);
		const n = real ? (await throwDice([{ sides: rows.length, qty: 1 }]))[0][0] : 1 + Math.floor(Math.random() * rows.length);
		setPicked(rows[n - 1]?.id ?? null);
		setRolling(false);
	};
	const at = rows.findIndex((r) => r.id === picked);

	return (
		<>
			{canRoll && (
				<div className={styles.tableRoll}>
					<button type="button" className="button button-ghost" onClick={roll} disabled={rolling}>
						<Icon name="dice" size={14} />
						Roll d{rows.length}
					</button>
					<span role="status">
						{rolling ? (
							"Rolling…"
						) : at >= 0 ? (
							<>
								<b className="mono">{at + 1}</b> {rows[at].cells.filter(Boolean).join(" · ")}
							</>
						) : null}
					</span>
				</div>
			)}
			<div className={styles.tableWrap} tabIndex={0} role="region" aria-label={module.title || "Table"}>
				<table className={styles.table}>
					{(module.rollable || columns.some(Boolean)) && (
						<thead>
							<tr>
								{module.rollable && <th className={styles.tableNum}>d{rows.length}</th>}
								{columns.map((c, i) => (
									<th key={i}>{c}</th>
								))}
							</tr>
						</thead>
					)}
					<tbody>
						{rows.map((r, i) => (
							<tr key={r.id} data-picked={r.id === picked ? "" : undefined}>
								{module.rollable && <td className={`mono ${styles.tableNum}`}>{i + 1}</td>}
								{columns.map((_, c) => (
									<td key={c}>{r.cells[c]}</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
};
