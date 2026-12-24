import { createRootRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigation } from "../sections/Navigation/Navigation";
import { ErrComp } from "../components/ErrComp/ErrComp";
import { Toaster } from "sonner";
import { SaveStatus } from "../components/SaveStatus/SaveStatus";
import styles from "../routeStyles/root.module.css";
import { useUserStore } from "../zustand/stores";
import { RESET_PASSWORD_PATH } from "../utilities/passwordReset";
import { PopupLayerContext } from "../components/Popup/popupLayer";

const hasViewTransitions = "startViewTransition" in document;

export const Route = createRootRoute({
	component: Root,
	errorComponent: () => <ErrComp />,
	notFoundComponent: () => <ErrComp />,
});

function Root() {
	const { user: id } = useUserStore();
	// The screen being shown. `location` is already the next one while that loads,
	// which would restart the screen we're leaving just before it fades out.
	const pathname = useRouterState({ select: (s) => s.matches[s.matches.length - 1]?.pathname ?? s.location.pathname });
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
					// Scrolled away, the sheet tabs fade with the screen instead of
					// sliding back in behind the header (see sheet.module.css).
					onScroll={(e) => e.currentTarget.toggleAttribute("data-scrolled", e.currentTarget.scrollTop > 4)}
				>
					{/* Browsers with view transitions fade between screens by
					    themselves (see index.css). For the rest, keying by pathname
					    replays a fade + slide on each navigation. */}
					<motion.div
						key={pathname}
						className={`${styles.pageWrap} ${(pathname === "/" || pathname === RESET_PASSWORD_PATH) && styles.loginPageWrap}`}
						initial={hasViewTransitions ? false : { opacity: 0, y: 12 }}
						animate={{ opacity: 1, y: 0 }}
						transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
					>
						<Outlet />
					</motion.div>
				</main>
			</PopupLayerContext.Provider>
			<div ref={setPopupLayer} className={styles.popupLayer} />
			{id && <SaveStatus />}
			<Toaster theme="dark" />
		</>
	);
}
