/* While a view transition plays, the browser shows snapshots and ignores the
 * real page, so a click lands on the document itself and nothing happens. Here
 * such a click ends the transition and goes to what is under the pointer, so
 * tabs can be clicked as fast as you like. */

const CLICKABLE = "button, a, input, select, textarea, label, summary, [data-clickable]";

export const allowClicksDuringTransitions = () => {
	if (!("startViewTransition" in document)) return;

	let active: ViewTransition | null = null;
	const start = document.startViewTransition;
	// The router keeps no hold of the transitions it starts, so note them here.
	document.startViewTransition = function (...args: Parameters<typeof start>) {
		const transition = start.apply(document, args);
		active = transition;
		// Being cut short by the next one is normal, not an error.
		transition.ready.catch(() => {});
		transition.finished
			.catch(() => {})
			.finally(() => {
				if (active === transition) active = null;
			});
		return transition;
	};

	let blocked = false;
	document.addEventListener(
		"pointerdown",
		(e) => {
			blocked = !!active && e.target === document.documentElement;
		},
		true,
	);
	document.addEventListener(
		"click",
		(e) => {
			if (!blocked || e.target !== document.documentElement) return;
			blocked = false;
			active?.skipTransition();
			const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(CLICKABLE);
			target?.focus({ preventScroll: true });
			target?.click();
		},
		true,
	);
};
