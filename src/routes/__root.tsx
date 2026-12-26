import { createRootRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigation } from "../sections/Navigation/Navigation";
import { ErrComp } from "../components/ErrComp/ErrComp";
import { Toaster } from "sonner";
import { SaveStatus } from "../components/SaveStatus/SaveStatus";
import styles from "../routeStyles/root.module.css";
import { useUserStore } from "../zustand/stores";
import { RESET_PASSWORD_PATH } from "../utilities/passwordReset";
import { usePageReplays } from "../utilities/replayPage";
import { PopupLayerContext } from "../components/Popup/popupLayer";

/** The sheet (dnd or daggerheart) that is open, if any. */
let openSheet: string | undefined;

/** Holds one page. Keyed by its path, so each page gets a new one and the
 *  animation in index.css (page-in) plays. */
const Page = ({ pathname, className, children }: { pathname: string; className: string; children: React.ReactNode }) => {
	const sheet = pathname.match(/^\/(dnd|daggerheart)\//)?.[1];
	const [tabSwitch] = useState(() => !!sheet && sheet === openSheet);
	useEffect(() => {
		openSheet = sheet;
	}, [sheet]);
	return <div className={`page-in ${tabSwitch ? "tab-switch" : ""} ${className}`}>{children}</div>;
};

export const Route = createRootRoute({
	component: Root,
	errorComponent: () => <ErrComp />,
	notFoundComponent: () => <ErrComp />,
});

function Root() {
	const { user: id } = useUserStore();
	// The page being shown. `location` is already the next one while that loads.
	const pathname = useRouterState({ select: (s) => s.matches[s.matches.length - 1]?.pathname ?? s.location.pathname });
	const replays = usePageReplays((s) => s.count);
	const mainRef = useRef<HTMLElement>(null);
	// Where page popups render (see popupLayer.ts). Set once the layer mounts.
	const [popupLayer, setPopupLayer] = useState<HTMLDivElement | null>(null);

	// <main> is the app's scroll container, so every screen change starts at the top.
	useLayoutEffect(() => {
		mainRef.current?.scrollTo(0, 0);
	}, [pathname]);

	useEffect(() => {
		const handleContextMenu = (e: any) => {
			const userAgent = navigator.userAgent.toLowerCase();
			// RegEx checking for distinct tablet indicators across major operating systems
			const tabletRegex = /(ipad|tablet|(android(?!.*mobile))|(windows(?!.*phone)(.*touch))|kindle|playbook|silk)/g;
			const isTablet = tabletRegex.test(userAgent)
			
			if (isTablet) {
				e.preventDefault();
			}
		};
		document.addEventListener("contextmenu", handleContextMenu);
		return () => {
			document.removeEventListener("contextmenu", handleContextMenu);
		};
	}, []);

	return (
		<>
			{id && <Navigation />}
			<PopupLayerContext.Provider value={popupLayer}>
				<main
					ref={mainRef}
					className={`${styles.main}`}
				>
					<Page
						key={`${pathname} ${replays}`}
						pathname={pathname}
						className={`${styles.pageWrap} ${(pathname === "/" || pathname === RESET_PASSWORD_PATH) && styles.loginPageWrap}`}
					>
						<Outlet />
					</Page>
				</main>
			</PopupLayerContext.Provider>
			<div ref={setPopupLayer} className={styles.popupLayer} />
			{id && <SaveStatus />}
			<Toaster theme="dark" offset={{ bottom: "var(--toast-bottom, 24px)" }} mobileOffset={{ bottom: "var(--toast-bottom, 16px)" }} />
		</>
	);
}
