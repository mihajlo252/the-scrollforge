import { useId, useRef } from "react";
import { Icon } from "../../../components/Primitives";
import { FieldGroup, TextField } from "./Fields";
import { newRow } from "./actHelpers";
import campaignStyles from "../../../routeStyles/campaigns.module.css";
import styles from "./Acts.module.css";

const MAX_COLUMNS = 8;

/* The GM's own table: name the columns, fill in the rows. Enter goes to the row
 * below (adding one at the end), Shift+Enter starts a new line in the cell. */
export const TableFields = ({ module, onChange }: { module: TableModule; onChange: (m: TableModule) => void }) => {
	const { columns, rows } = module;
	const rollId = useId();
	const grid = useRef<HTMLTableElement>(null);

	const setCell = (r: number, c: number, text: string) =>
		onChange({ ...module, rows: rows.map((row, i) => (i === r ? { ...row, cells: columns.map((_, j) => (j === c ? text : (row.cells[j] ?? ""))) } : row)) });
	const addRow = () => onChange({ ...module, rows: [...rows, newRow(columns.length)] });
	const removeColumn = (c: number) =>
		onChange({
			...module,
			columns: columns.filter((_, j) => j !== c),
			rows: rows.map((row) => ({ ...row, cells: columns.map((_, j) => row.cells[j] ?? "").filter((_, j) => j !== c) })),
		});
	const goTo = (r: number, c: number) => {
		if (r >= rows.length) addRow();
		// Once the new row is there.
		requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-cell="${r}-${c}"]`)?.focus());
	};

	return (
		<>
			<TextField label="Title" value={module.title} placeholder="Rumours in Ironvale" onChange={(title) => onChange({ ...module, title })} />
			<label className={`${styles.check} ${styles.rollCheck}`} htmlFor={rollId}>
				<input id={rollId} type="checkbox" checked={module.rollable} onChange={(e) => onChange({ ...module, rollable: e.target.checked })} />
				Roll on this table
				<span className={campaignStyles.fieldHint}>Numbers the rows, and a die picks one.</span>
			</label>
			<FieldGroup title="Rows" addLabel="Add row" onAdd={addRow}>
				<div className={styles.tableWrap}>
					<table ref={grid} className={`${styles.table} ${styles.tableEdit}`}>
						<thead>
							<tr>
								{module.rollable && <th className={styles.tableNum}>d{rows.length}</th>}
								{columns.map((name, c) => (
									<th key={c}>
										<span className={styles.colHd}>
											<input
												className="input"
												value={name}
												placeholder={`Column ${c + 1}`}
												aria-label={`Name of column ${c + 1}`}
												onChange={(e) => onChange({ ...module, columns: columns.map((x, j) => (j === c ? e.target.value : x)) })}
											/>
											{columns.length > 1 && (
												<button
													type="button"
													className="sf-icon-btn"
													aria-label={`Remove column ${name || c + 1}`}
													title="Remove column"
													onClick={() => removeColumn(c)}
												>
													<Icon name="close" size={12} />
												</button>
											)}
										</span>
									</th>
								))}
								<th className={styles.tableTool}>
									{columns.length < MAX_COLUMNS && (
										<button
											type="button"
											className="sf-icon-btn"
											aria-label="Add column"
											title="Add column"
											onClick={() => onChange({ ...module, columns: [...columns, ""] })}
										>
											<Icon name="plus" size={13} />
										</button>
									)}
								</th>
							</tr>
						</thead>
						<tbody>
							{rows.map((row, r) => (
								<tr key={row.id}>
									{module.rollable && <td className={`mono ${styles.tableNum}`}>{r + 1}</td>}
									{columns.map((name, c) => (
										<td key={c}>
											<textarea
												className="input"
												rows={1}
												data-cell={`${r}-${c}`}
												value={row.cells[c] ?? ""}
												aria-label={`${name || `Column ${c + 1}`}, row ${r + 1}`}
												onChange={(e) => setCell(r, c, e.target.value)}
												onKeyDown={(e) => {
													if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
													e.preventDefault();
													goTo(r + 1, c);
												}}
											></textarea>
										</td>
									))}
									<td className={styles.tableTool}>
										<button
											type="button"
											className="sf-icon-btn"
											aria-label={`Remove row ${r + 1}`}
											title="Remove row"
											onClick={() => onChange({ ...module, rows: rows.filter((x) => x.id !== row.id) })}
										>
											<Icon name="close" size={12} />
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<span className={campaignStyles.fieldHint}>Enter moves to the row below. Empty rows aren't kept.</span>
			</FieldGroup>
		</>
	);
};
