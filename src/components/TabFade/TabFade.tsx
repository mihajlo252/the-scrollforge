import { AnimatePresence, motion } from "framer-motion";

/** The app's transition between tabs inside a page: the old content fades up and
 *  out, then the new one rises in. `id` says which tab is showing. (Tabs that are
 *  pages of their own use the page transition in index.css, made to match.)
 *
 *  onUpdate keeps framer on its main-thread animator, so the exit doesn't flash
 *  (see Popup.tsx). */
export const TabFade = ({
	id,
	className,
	onSwitched,
	children,
}: {
	id: string | number;
	className?: string;
	/** After the old content has gone, before the new one shows. */
	onSwitched?: () => void;
	children: React.ReactNode;
}) => (
	<AnimatePresence mode="wait" initial={false} onExitComplete={onSwitched}>
		<motion.div
			key={id}
			className={className}
			initial={{ opacity: 0, y: 10 }}
			animate={{ opacity: 1, y: 0 }}
			exit={{ opacity: 0, y: -6 }}
			transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
			onUpdate={() => {}}
		>
			{children}
		</motion.div>
	</AnimatePresence>
);
