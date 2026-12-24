import { useMemo, useRef, type Dispatch, type SetStateAction } from "react";
import { marked } from "marked";
import { Frame } from "../components/Frame/Frame";
import { Popup } from "../components/Popup/Popup";
import { TabFade } from "../components/TabFade/TabFade";
import { Icon } from "../components/Primitives";
import help from "./HelpCenter.module.css";
import styles from "./PatchNotes.module.css";

// The markdown files are the single source of truth for the app's legal pages:
// privacy.md, terms.md, and credits.md (the attribution notices the game
// licenses require). Edit those files; this popup only shows them.
const files = import.meta.glob(["./privacy.md", "./terms.md", "./credits.md"], {
	query: "?raw",
	import: "default",
	eager: true,
}) as Record<string, string>;

export type LegalTab = "privacy" | "terms" | "credits";

const TABS: { id: LegalTab; label: string }[] = [
	{ id: "privacy", label: "Privacy" },
	{ id: "terms", label: "Terms" },
	{ id: "credits", label: "Credits" },
];

marked.setOptions({ breaks: true, gfm: true });

// Links leave the app in a new tab, so the player's sheet stays open.
const toHtml = (md: string) =>
	(marked.parse(md) as string).replace(/<a href="(https?:)/g, '<a target="_blank" rel="noopener noreferrer" href="$1');

export const Legal = ({
	toggle,
	closerFunc,
	tab,
	setTab,
}: {
	toggle: boolean;
	closerFunc: Dispatch<SetStateAction<boolean>>;
	tab: LegalTab;
	setTab: (tab: LegalTab) => void;
}) => {
	const html = useMemo(() => toHtml(files[`./${tab}.md`] ?? ""), [tab]);
	const bodyRef = useRef<HTMLDivElement>(null);

	return (
		<Popup closerFunc={closerFunc} toggle={toggle}>
			<Frame classes={`column-direction ${styles.frame}`}>
				<div className={styles.header}>
					<div className="card-title">Legal &amp; Credits</div>
					<button type="button" className="sf-icon-btn" onClick={() => closerFunc(false)} aria-label="Close legal and credits">
						<Icon name="close" size={16} />
					</button>
				</div>
				<div className="tabs full" role="tablist">
					{TABS.map((t) => (
						<button
							key={t.id}
							type="button"
							role="tab"
							aria-selected={tab === t.id}
							className="tab stretch"
							data-active={tab === t.id}
							onClick={() => setTab(t.id)}
						>
							{t.label}
						</button>
					))}
				</div>
				<div
					ref={bodyRef}
					role="tabpanel"
					className={styles.body}
				>
					{/* Each document starts at its top. */}
					<TabFade id={tab} onSwitched={() => bodyRef.current?.scrollTo(0, 0)}>
						<div className={`text-content ${help.markdown}`} dangerouslySetInnerHTML={{ __html: html }} />
					</TabFade>
				</div>
				<button type="button" className="button button-primary" onClick={() => closerFunc(false)}>
					Close
				</button>
			</Frame>
		</Popup>
	);
};

export default Legal;
