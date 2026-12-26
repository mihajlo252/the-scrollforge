import styles from "./Frame.module.css";

export const Frame = ({ classes, hoverable, children }: { classes?: string; hoverable?: boolean; children: React.ReactNode }) => {
	return (
		<section
			tabIndex={hoverable ? 0 : -1}
			className={`frame ${hoverable ? `hoverable ${styles.hoverableCard}` : ""} ${classes ?? ""}`}
		>
			<span className="frame-corner tl" />
			<span className="frame-corner tr" />
			<span className="frame-corner bl" />
			<span className="frame-corner br" />
			{children}
		</section>
	);
};
