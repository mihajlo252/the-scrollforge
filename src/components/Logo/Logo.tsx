import { Link, useLocation } from "@tanstack/react-router";
import { replayPage } from "../../utilities/replayPage";
import { useUserStore } from "../../zustand/stores";
import styles from "./Logo.module.css";

export const Logo = ({ size, focusable, compact }: { size?: string; focusable?: boolean; compact?: boolean }) => {
	// Signed in, "/" would only forward to the profile, flashing the sign-in page.
	const signedIn = useUserStore((s) => !!s.user);
	const to = signedIn ? "/profile" : "/";
	const { pathname } = useLocation();
	const logoStyle = size ? ({ "--logo-size": size } as React.CSSProperties) : undefined;

	return (
		<Link
			to={to}
			className={`${styles.logo} ${compact ? styles.compact : ""}`}
			tabIndex={focusable ? 0 : -1}
			style={logoStyle}
			// Already on the profile: there is nowhere to go, so open it anew.
			onClick={(e) => {
				if (!signedIn || pathname !== to || e.ctrlKey || e.metaKey || e.shiftKey) return;
				e.preventDefault();
				replayPage();
			}}
		>
			<img src=".\assets\the-scrollforge-logo.png" width={size} />
		</Link>
	);
};
