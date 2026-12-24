import { useRef } from "react";
import { Frame } from "../Frame/Frame";
import { TabFade } from "../TabFade/TabFade";
import { Icon } from "../Primitives";
import styles from "./Rest.module.css";

export type RestKind = "short" | "long";

/** Counts openings. As a key it gives every opening a fresh body, even when the
 *  popup is reopened while the previous one is still fading out. */
export const useOpenCount = (toggle: boolean) => {
	const seen = useRef({ toggle: false, count: 0 });
	if (toggle && !seen.current.toggle) seen.current.count++;
	seen.current.toggle = toggle;
	return seen.current.count;
};

/** Shared shell of both systems' rest popups. */
export const RestFrame = ({
	kind,
	setKind,
	onClose,
	onFinish,
	disabled,
	children,
}: {
	kind: RestKind;
	setKind: (kind: RestKind) => void;
	onClose: () => void;
	onFinish: () => void;
	disabled?: boolean;
	children: React.ReactNode;
}) => (
	<Frame classes={`column-direction ${styles.frame}`}>
		<div className={styles.header}>
			<div className="card-title">Rest</div>
			<button type="button" className="sf-icon-btn" onClick={onClose} aria-label="Close rest">
				<Icon name="close" size={16} />
			</button>
		</div>
		<div className="tabs full">
			{(["short", "long"] as const).map((k) => (
				<button key={k} type="button" className="tab stretch" data-active={kind === k} aria-pressed={kind === k} onClick={() => setKind(k)}>
					{k === "short" ? "Short Rest" : "Long Rest"}
				</button>
			))}
		</div>
		<div className={styles.body}>
			<TabFade id={kind} className={styles.fade}>
				{children}
			</TabFade>
		</div>
		<div className={styles.actions}>
			<button type="button" className="button button-primary" onClick={onFinish} disabled={disabled}>
				Finish {kind} rest
			</button>
			<button type="button" className="button button-ghost" onClick={onClose}>
				Cancel
			</button>
		</div>
	</Frame>
);

export const Stepper = ({
	value,
	label,
	onChange,
	canAdd,
}: {
	value: number;
	label: string;
	onChange: (next: number) => void;
	canAdd: boolean;
}) => (
	<div className={styles.stepper}>
		<button type="button" className="button button-ghost short" onClick={() => onChange(value - 1)} disabled={value < 1} aria-label={`Fewer: ${label}`}>
			−
		</button>
		<span className={`mono ${styles.count}`}>{value}</span>
		<button type="button" className="button button-ghost short" onClick={() => onChange(value + 1)} disabled={!canAdd} aria-label={`More: ${label}`}>
			+
		</button>
	</div>
);
