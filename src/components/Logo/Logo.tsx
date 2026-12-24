import { Link } from "@tanstack/react-router";
import { useUserStore } from "../../zustand/stores";
import styles from "./Logo.module.css";

export const Logo = ({ size, focusable, compact }: { size?: string; focusable?: boolean; compact?: boolean }) => {
	// Signed in, "/" would only forward to the profile, flashing the sign-in page.
	const signedIn = useUserStore((s) => !!s.user);
	const logoStyle = size ? ({ "--logo-size": size } as React.CSSProperties) : undefined;

	return (
		<Link to={signedIn ? "/profile" : "/"} className={`${styles.logo} ${compact ? styles.compact : ""}`} tabIndex={focusable ? 0 : -1} style={logoStyle}>
			<img src=".\assets\the-scrollforge-logo.png" width={size} />
		</Link>
	);
};
