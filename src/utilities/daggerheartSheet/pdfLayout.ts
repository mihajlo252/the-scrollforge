import { PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";

/* Small layout toolkit for drawing The Scrollforge's own character sheet with
 * pdf-lib. Coordinates here are measured from the TOP of the page (pdf-lib's
 * origin is bottom-left), and text positions are baselines. */

export const PAGE_W = 612; // US Letter; with the margins below it also prints on A4
export const PAGE_H = 792;
export const MARGIN = 36;
/** Lowest point content may reach: the credit strip sits below it. */
export const CONTENT_BOTTOM = PAGE_H - MARGIN - 24;

export const C = {
	ink: rgb(0.13, 0.12, 0.11),
	soft: rgb(0.33, 0.3, 0.26),
	faint: rgb(0.56, 0.52, 0.45),
	rule: rgb(0.78, 0.73, 0.64),
	gold: rgb(0.6, 0.45, 0.16),
	panel: rgb(0.97, 0.955, 0.925),
	white: rgb(1, 1, 1),
};

export interface Fonts {
	/** Cormorant Garamond SemiBold: headings. */
	display: PDFFont;
	/** Cormorant Garamond Bold: big numbers and the name. */
	displayBold: PDFFont;
	/** EB Garamond Regular / Italic / SemiBold: everything else. */
	body: PDFFont;
	italic: PDFFont;
	bodyBold: PDFFont;
}

/** pdf-lib can't draw tabs or carriage returns; everything else the fonts lack
 *  falls back to an empty glyph rather than throwing. */
export const clean = (s?: string | null) => (s ?? "").replace(/\r/g, "").replace(/\t/g, " ");

export const fmtMod = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

const pdfY = (top: number) => PAGE_H - top;

export type Align = "left" | "center" | "right";

export const text = (page: PDFPage, s: string, x: number, base: number, font: PDFFont, size: number, color = C.ink, align: Align = "left") => {
	const str = clean(s);
	if (!str) return;
	const w = font.widthOfTextAtSize(str, size);
	const dx = align === "center" ? -w / 2 : align === "right" ? -w : 0;
	page.drawText(str, { x: x + dx, y: pdfY(base), size, font, color });
};

/** Width of a `label`: letter-spaced capitals. */
export const labelWidth = (s: string, font: PDFFont, size: number, spacing = 0.9) => {
	const chars = [...clean(s).toUpperCase()];
	return chars.reduce((sum, ch) => sum + font.widthOfTextAtSize(ch, size), 0) + spacing * Math.max(chars.length - 1, 0);
};

/** Letter-spaced small capitals for labels. */
export const label = (page: PDFPage, s: string, x: number, base: number, font: PDFFont, size: number, color = C.faint, align: Align = "left", spacing = 0.9) => {
	const chars = [...clean(s).toUpperCase()];
	const w = labelWidth(s, font, size, spacing);
	let cx = x + (align === "center" ? -w / 2 : align === "right" ? -w : 0);
	for (const ch of chars) {
		page.drawText(ch, { x: cx, y: pdfY(base), size, font, color });
		cx += font.widthOfTextAtSize(ch, size) + spacing;
	}
};

/** Shortens text with an ellipsis so it fits in `maxW`. */
export const fit = (font: PDFFont, s: string, size: number, maxW: number) => {
	let str = clean(s).replace(/\s+/g, " ").trim();
	if (font.widthOfTextAtSize(str, size) <= maxW) return str;
	while (str.length > 1 && font.widthOfTextAtSize(`${str}…`, size) > maxW) str = str.slice(0, -1);
	return `${str.trimEnd()}…`;
};

/** Word-wraps text to `width`; "\n" starts a new paragraph, "" lines are gaps. */
export const wrap = (font: PDFFont, size: number, s: string, width: number): string[] => {
	const out: string[] = [];
	for (const para of clean(s).split("\n")) {
		const words = para.split(/\s+/).filter(Boolean);
		if (!words.length) {
			out.push("");
			continue;
		}
		let line = "";
		for (const word of words) {
			const candidate = line ? `${line} ${word}` : word;
			if (font.widthOfTextAtSize(candidate, size) <= width) {
				line = candidate;
				continue;
			}
			if (line) out.push(line);
			// A single word wider than the column is broken across lines.
			let rest = word;
			while (rest.length > 1 && font.widthOfTextAtSize(rest, size) > width) {
				let i = rest.length - 1;
				while (i > 1 && font.widthOfTextAtSize(rest.slice(0, i), size) > width) i--;
				out.push(rest.slice(0, i));
				rest = rest.slice(i);
			}
			line = rest;
		}
		out.push(line);
	}
	return out;
};

export const hline = (page: PDFPage, x1: number, x2: number, top: number, color = C.rule, thickness = 0.6) =>
	page.drawLine({ start: { x: x1, y: pdfY(top) }, end: { x: x2, y: pdfY(top) }, thickness, color });

export const box = (page: PDFPage, x: number, top: number, w: number, h: number, opts: { fill?: ReturnType<typeof rgb>; border?: ReturnType<typeof rgb>; width?: number } = {}) =>
	page.drawRectangle({
		x,
		y: pdfY(top + h),
		width: w,
		height: h,
		color: opts.fill,
		borderColor: opts.border,
		borderWidth: opts.border ? (opts.width ?? 0.7) : 0,
	});

export const circle = (page: PDFPage, cx: number, cy: number, r: number, filled: boolean, color = C.ink) =>
	page.drawCircle({ x: cx, y: pdfY(cy), size: r, color: filled ? color : undefined, borderColor: color, borderWidth: 0.7 });

export const diamond = (page: PDFPage, cx: number, cy: number, r: number, color = C.ink) =>
	page.drawSvgPath(`M 0 ${-r} L ${r} 0 L 0 ${r} L ${-r} 0 Z`, { x: cx, y: pdfY(cy), borderColor: color, borderWidth: 0.7 });

/** Paragraphs with optional bullet items, the shape feature text comes in. */
export type Para = { text: string; bullet?: boolean };

export interface TextStyle {
	font: PDFFont;
	size: number;
	leading: number;
	color?: ReturnType<typeof rgb>;
	paraGap?: number;
}

/** Measures and draws wrapped paragraphs inside a fixed width. */
export const paragraphs = (paras: Para[], style: TextStyle, width: number) => {
	const indent = 9;
	const laid = paras
		.filter((p) => clean(p.text).trim())
		.map((p) => ({ bullet: !!p.bullet, lines: wrap(style.font, style.size, p.text, width - (p.bullet ? indent : 0)) }));
	const gap = style.paraGap ?? style.leading * 0.35;
	const height = laid.reduce((h, p, i) => h + p.lines.length * style.leading + (i > 0 ? (p.bullet ? 0 : gap) : 0), 0);
	const draw = (page: PDFPage, x: number, top: number) => {
		let y = top;
		laid.forEach((p, i) => {
			if (i > 0 && !p.bullet) y += gap;
			p.lines.forEach((line, li) => {
				const base = y + style.size;
				if (p.bullet && li === 0) text(page, "•", x + 1, base, style.font, style.size, style.color ?? C.ink);
				text(page, line, x + (p.bullet ? indent : 0), base, style.font, style.size, style.color ?? C.ink);
				y += style.leading;
			});
		});
	};
	return { height, draw };
};

/** One piece of flowing content. Blocks never split across columns. */
export interface Block {
	height: (width: number) => number;
	draw: (page: PDFPage, x: number, top: number, width: number) => void;
	/** Keep on the same column as the next block (section headings). */
	keepWithNext?: boolean;
	gapAfter?: number;
}

export interface Region {
	x: number;
	width: number;
}

/** Places blocks top to bottom through a page's columns, adding pages as needed.
 *  `layout` says where the columns are on a given page and where content starts. */
export class Flow {
	pages: PDFPage[] = [];
	private col = 0;
	private y = 0;
	private page!: PDFPage;
	private cols: Region[] = [];
	private top = 0;

	constructor(
		private doc: PDFDocument,
		private layout: (page: PDFPage, index: number) => { columns: Region[]; top: number },
		first?: { page: PDFPage; columns: Region[]; top: number },
	) {
		if (first) {
			this.page = first.page;
			this.pages.push(first.page);
			this.cols = first.columns;
			this.top = first.top;
			this.y = first.top;
		} else this.newPage();
	}

	newPage() {
		this.page = this.doc.addPage([PAGE_W, PAGE_H]);
		this.pages.push(this.page);
		const { columns, top } = this.layout(this.page, this.pages.length - 1);
		this.cols = columns;
		this.top = top;
		this.col = 0;
		this.y = top;
	}

	private nextColumn() {
		if (this.col + 1 < this.cols.length) {
			this.col++;
			this.y = this.top;
		} else this.newPage();
	}

	/** Space left in the current column. */
	remaining() {
		return CONTENT_BOTTOM - this.y;
	}

	/** Continue on a fresh page, unless the current page is still empty. */
	breakPage() {
		if (this.col === 0 && this.y === this.top) return;
		this.newPage();
	}

	add(blocks: Block[]) {
		blocks.forEach((block, i) => {
			const width = this.cols[this.col].width;
			let need = block.height(width);
			// A heading moves with the first block after it.
			if (block.keepWithNext && blocks[i + 1]) need += (block.gapAfter ?? 0) + blocks[i + 1].height(width);
			if (this.y + need > CONTENT_BOTTOM && this.y > this.top) this.nextColumn();
			const col = this.cols[this.col];
			block.draw(this.page, col.x, this.y, col.width);
			this.y += block.height(col.width) + (block.gapAfter ?? 0);
		});
	}
}
