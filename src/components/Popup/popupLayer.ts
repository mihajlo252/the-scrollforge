import { createContext } from "react";

/** The element page popups render into: a layer right after <main>, outside
 *  every card. Each `.frame` isolates its own stacking context, so a popup
 *  rendered inside a card can only stack within that card, and any card later
 *  on the page paints over it. Null outside the page (e.g. the header), where
 *  popups render in place as before. */
export const PopupLayerContext = createContext<HTMLElement | null>(null);
