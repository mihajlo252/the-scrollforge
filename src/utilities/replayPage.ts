import { create } from "zustand";

/** How often the current page was opened again; part of its key in __root. */
export const usePageReplays = create<{ count: number }>(() => ({ count: 0 }));

/** Opens the current page again, from the top. */
export const replayPage = () => {
	usePageReplays.setState((s) => ({ count: s.count + 1 }));
	document.querySelector("main")?.scrollTo(0, 0);
};
