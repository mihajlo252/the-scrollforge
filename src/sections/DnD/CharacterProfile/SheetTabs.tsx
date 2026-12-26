import { useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { TabBar } from "../../../components/Primitives";
import { RollDock } from "../../../components/RollDock/RollDock";
import { useCharacterStore } from "../../../zustand/stores";
import { ReadOnlyBanner } from "../../../components/ReadOnlyBanner/ReadOnlyBanner";
import styles from "./sheet.module.css";

const SHEET_TABS = [
	{ id: "combat", label: "Combat", icon: "sword", to: "/dnd/character" },
	{ id: "spells", label: "Spells", icon: "sparkle", to: "/dnd/spells" },
	{ id: "traits", label: "Traits", icon: "scroll", to: "/dnd/traits" },
	{ id: "attacks", label: "Attacks", icon: "bolt", to: "/dnd/attacks" },
	{ id: "inventory", label: "Inventory", icon: "bag", to: "/dnd/inventory" },
	{ id: "inspiration", label: "Inspiration", icon: "star", to: "/dnd/inspiration" },
] as const;

const ROLL_HINT = "Tap a save or skill to change proficiency";

export const SheetTabs = ({ active }: { active: string }) => {
	const navigate = useNavigate();
	const router = useRouter();

	// Preload every sibling tab's code-split chunk up front so switching
	// tabs is instant (no first-load flicker). These use programmatic
	// navigation, which intent-preloading doesn't cover.
	useEffect(() => {
		SHEET_TABS.forEach((t) => {
			Promise.resolve(router.preloadRoute({ to: t.to })).catch(() => {});
		});
	}, [router]);

	const viewOnly = useCharacterStore((s) => s.viewOnly);

	return (
		<>
			{viewOnly && <ReadOnlyBanner />}
			{/* On phones this is a bar along the bottom of the screen (global.css). */}
			<div className={`sf-sheet-bar sf-stays ${styles.tabsRow}`}>
				<RollDock place="bar" show={active === "combat"} hint={ROLL_HINT} />
				<TabBar
					tabs={SHEET_TABS}
					active={active}
					onChange={(id: string) => {
						const tab = SHEET_TABS.find((t) => t.id === id);
						if (tab && tab.id !== active) navigate({ to: tab.to });
					}}
				/>
			</div>
			<RollDock place="float" show={active === "combat"} hint={ROLL_HINT} />
		</>
	);
};
