import * as vscode from "vscode";

// Advance width / font size of common monospace fonts. Extensions can't read the editor's real font
// metrics, so fonts not listed fall back to 0.6, which most monospace fonts sit close to.
const CHAR_WIDTH_RATIOS: [prefix: string, ratio: number][] = [
	["consolas", 0.55],
	["cascadia", 0.586],
	["ubuntu mono", 0.5],
	["iosevka", 0.5],
];
const DEFAULT_CHAR_WIDTH_RATIO = 0.6;

export interface EditorMetrics {
	fontSize: number;
	charWidth: number;
	// px from the editor's left edge to column 0, once comment threads have reserved their gutter space
	contentLeft: number;
}

function charWidthRatio(fontFamily: string): number {
	const first = fontFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, "").toLowerCase();
	return CHAR_WIDTH_RATIOS.find(([prefix]) => first.startsWith(prefix))?.[1] ?? DEFAULT_CHAR_WIDTH_RATIO;
}

function lineHeightPx(setting: number, fontSize: number): number {
	let lineHeight = setting;
	if (lineHeight === 0) {
		lineHeight = fontSize * (process.platform === "darwin" ? 1.5 : 1.35);
	} else if (lineHeight < 8) {
		lineHeight *= fontSize;
	}
	return Math.max(8, Math.round(lineHeight));
}

function decorationsWidthPx(setting: unknown, charWidth: number): number {
	const ch = typeof setting === "string" ? setting.match(/^(\d+(?:\.\d+)?)ch$/) : null;
	if (ch) {
		return Number(ch[1]) * charWidth;
	}
	return Number(setting) || 0;
}

// Mirrors VS Code's EditorLayoutInfoComputer.computeLayout, with what the workbench layers on top:
// file editors force lineNumbersMinChars to 3, and once a comment thread exists the comments feature
// sets lineDecorationsWidth to `width - 11 (when folding shows) + 24`. Checked against VS Code 1.133.
export function editorMetrics(document: vscode.TextDocument): EditorMetrics {
	const editor = vscode.workspace.getConfiguration("editor", document);
	const fontSize = editor.get<number>("fontSize") || 14;
	const charWidth = fontSize * charWidthRatio(editor.get<string>("fontFamily") ?? "") + (editor.get<number>("letterSpacing") ?? 0);

	const glyphMargin = editor.get<boolean>("glyphMargin") === false
		? 0
		: lineHeightPx(editor.get<number>("lineHeight") ?? 0, fontSize);
	const lineNumbers = editor.get<string>("lineNumbers") === "off"
		? 0
		: Math.round(Math.max(String(document.lineCount).length, 3) * charWidth);
	const folding = editor.get<boolean>("folding") !== false && editor.get<string>("showFoldingControls") !== "never";
	const decorations = decorationsWidthPx(editor.get("lineDecorationsWidth") ?? 10, charWidth)
		+ (folding ? 16 - 11 : 0) + 24;

	return { fontSize, charWidth, contentLeft: glyphMargin + lineNumbers + decorations };
}

export function visualColumn(lineText: string, character: number, tabSize: number): number {
	let column = 0;
	for (const ch of lineText.slice(0, character)) {
		column = ch === "\t" ? column + tabSize - (column % tabSize) : column + 1;
	}
	return column;
}
