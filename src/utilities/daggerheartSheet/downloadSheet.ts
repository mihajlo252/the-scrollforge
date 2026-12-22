import displayUrl from "../../assets/fonts/pdf/cormorant-garamond-semibold.ttf?url";
import displayBoldUrl from "../../assets/fonts/pdf/cormorant-garamond-bold.ttf?url";
import bodyUrl from "../../assets/fonts/pdf/eb-garamond-regular.ttf?url";
import italicUrl from "../../assets/fonts/pdf/eb-garamond-italic.ttf?url";
import bodyBoldUrl from "../../assets/fonts/pdf/eb-garamond-semibold.ttf?url";
import { buildDaggerheartSheet } from "./buildSheet";

/* Browser side of the sheet export: fetches the fonts (only now, not with the
 * app), builds the PDF and hands it to the player as a download. */

const fetchBytes = async (url: string) => {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Couldn't load a sheet font (${res.status})`);
	return res.arrayBuffer();
};

export const downloadDaggerheartSheet = async (character: DaggerheartCharacter) => {
	const [display, displayBold, body, italic, bodyBold] = await Promise.all(
		[displayUrl, displayBoldUrl, bodyUrl, italicUrl, bodyBoldUrl].map(fetchBytes),
	);
	const pdf = await buildDaggerheartSheet(character, { display, displayBold, body, italic, bodyBold });

	const url = URL.createObjectURL(new Blob([pdf as BlobPart], { type: "application/pdf" }));
	const a = document.createElement("a");
	a.href = url;
	a.download = `${(character.characterProfile.name || "hero").replace(/[^\w -]+/g, "").trim() || "hero"}-daggerheart-sheet.pdf`;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
};
