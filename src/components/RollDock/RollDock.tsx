import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useCharacterStore } from "../../zustand/stores";
import { prepareDice } from "../../utilities/dice";
import { useRollMode, useSheetRoll } from "../../utilities/sheetRolls";
import { Icon } from "../Primitives";
import styles from "./RollDock.module.css";

/** Is the switch on screen? Each tab is a page of its own, so the next one reads
 *  this to let the switch slide out. */
let onScreen = false;
const SLIDE_OUT_MS = 160;

/** An "i" button that opens a small note on what tapping the sheet does. */
const RollInfo = ({ hint, disabled }: { hint: string; disabled: boolean }) => {
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	const noteId = useId();

	// Closes with a tap anywhere else, or Escape.
	useEffect(() => {
		if (!open) return;
		const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
		const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		document.addEventListener("pointerdown", away);
		document.addEventListener("keydown", escape);
		return () => {
			document.removeEventListener("pointerdown", away);
			document.removeEventListener("keydown", escape);
		};
	}, [open]);

	return (
		<div ref={ref} className={styles.info}>
			<button
				type="button"
				className={styles.infoBtn}
				disabled={disabled}
				aria-label="How Roll works"
				aria-expanded={open}
				aria-controls={noteId}
				onClick={() => setOpen(!open)}
			>
				<Icon name="info" size={20} />
			</button>
			<div id={noteId} role="status">
				<AnimatePresence>
					{open && (
						<motion.div
							className={styles.note}
							initial={{ opacity: 0, y: 8 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, y: 8 }}
							transition={{ duration: 0.18, ease: "easeOut" }}
							// Stops a one-frame flash on closing (see Popup.tsx).
							onUpdate={() => {}}
						>
							<p>
								<b>Roll off</b> {hint}
							</p>
							<p>
								<b>Roll on</b> Tap anything lit up to roll it
							</p>
						</motion.div>
					)}
				</AnimatePresence>
			</div>
		</div>
	);
};

/** The Roll switch with the latest roll beside it. While it's on, everything
 *  that can be rolled lights up and a tap rolls it. It floats in the corner on
 *  computers ("float") and sits with the tab bar on phones and tablets ("bar").
 *  A tab without it passes show={false}. */
export const RollDock = ({ place, show, hint }: { place: "float" | "bar"; show: boolean; hint: string }) => {
	const last = useSheetRoll((s) => s.last);
	const id = useCharacterStore((s) => s.character?.id);
	const on = useRollMode((s) => s.on);

	const [leaving, setLeaving] = useState(() => !show && onScreen);
	useLayoutEffect(() => {
		if (!show) return;
		onScreen = true;
		return () => {
			onScreen = false;
		};
	}, [show]);
	useEffect(() => {
		if (!leaving) return;
		const gone = setTimeout(() => setLeaving(false), SLIDE_OUT_MS);
		return () => clearTimeout(gone);
	}, [leaving]);

	// Leaving the screen switches it off, so a sheet always opens ready to edit.
	useEffect(() => () => useRollMode.setState({ on: false }), []);

	if (!show && !leaving) return null;

	const roll = last?.id === id ? last : null;
	const dock = (
		<div
			className={`${styles.dock} ${styles[place]} ${place === "float" && show ? "sf-roll-float" : ""} ${show ? "" : styles.leaving}`}
			aria-hidden={!show}
		>
			<RollInfo hint={hint} disabled={!show} />
			<div className={styles.roll} role="status">
				{roll && (
					<>
						<strong className={styles.total}>{roll.total ?? "…"}</strong>
						<span className={styles.text}>
							<b>{roll.name}</b>
							<span>{roll.detail}</span>
						</span>
					</>
				)}
			</div>
			<button
				type="button"
				className={`button button-ghost ${styles.switch}`}
				role="switch"
				disabled={!show}
				aria-checked={on}
				onClick={() => {
					useRollMode.setState({ on: !on });
					prepareDice();
				}}
			>
				<Icon name="dice" size={16} /> Roll
				<span className={styles.state}>{on ? "On" : "Off"}</span>
			</button>
		</div>
	);
	// Cut off where the tabs begin, so it never slides over them.
	return place === "bar" ? <div className={styles.clip}>{dock}</div> : dock;
};
