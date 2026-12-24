import { useCanGoBack, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { Icon } from "./Primitives";

/** Goes back one step in history. A page opened directly has no step to go back
 *  to, so there it leads to the profile instead. */
export const BackButton = ({ classes }: { classes?: string }) => {
  const canGoBack = useCanGoBack();
  const { pathname } = useLocation();
  const router = useRouter();
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className={classes}
      aria-label="Back"
      disabled={!canGoBack && pathname === "/profile"}
      onClick={() => (canGoBack ? router.history.back() : navigate({ to: "/profile", replace: true }))}
    >
      <Icon name="back" />
    </button>
  );
};
