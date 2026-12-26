import { useEffect, useState } from "react";
import { Popup } from "../components/Popup/Popup";
import { prepareDice, throwDice } from "../utilities/dice";
import styles from "./DiceBox.module.css";

/** Free rolling: any number of one kind of die. */
export const DiceBoxComponent = () => {
	const [results, setResults] = useState<number[]>([]);
	const [quantity, setQuantity] = useState(1);
	const [rolling, setRolling] = useState(false);
	const [showDice, setShowDice] = useState(false);
	const total = results.reduce((a, b) => a + b, 0);

	useEffect(prepareDice, []);

	const roll = async (sides: number) => {
		setResults([]);
		setRolling(true);
		const [rolled] = await throwDice([{ sides, qty: Math.max(1, quantity || 1) }]);
		setResults(rolled);
		setRolling(false);
	};

	return (
		<div className={styles.wrap}>
			<div className={styles.col}>
				<input
					type="number"
					min={1}
					className="input"
					onChange={(e) => setQuantity(parseInt(e.target.value))}
					value={Number.isNaN(quantity) ? "" : quantity}
					placeholder="Quantity"
					aria-label="Number of dice"
				/>
				<div className={styles.grid}>
					{[4, 6, 8, 10, 12, 20, 100].map((d) => (
						<button key={d} type="button" className="button button-primary short" onClick={() => roll(d)} disabled={rolling}>
							D{d}
						</button>
					))}
				</div>
				<p className={styles.result} role="status">
					{rolling ? (
						"Rolling…"
					) : results.length === 0 ? (
						"Choose a die to roll."
					) : (
						<>
							{results.length > 4 ? (
								<button type="button" className={styles.link} onClick={() => setShowDice(true)}>
									Show Dice
								</button>
							) : (
								results.join(" + ")
							)}{" "}
							= {total}
						</>
					)}
				</p>
			</div>
			<Popup closerFunc={setShowDice} toggle={showDice}>
				<p className={styles.popupResult}>
					{results.join(" + ")} = {total}
				</p>
			</Popup>
		</div>
	);
};
