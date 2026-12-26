import * as vscode from "vscode";

export interface TextSegment {
	text: string;
	offset: number;
}
// concatenate per line tokens to retrieve full context
const NEXT_LINE = /^[ \t]*\r?\n[ \t]*$/;

const COMMENT = 0;
const STRING = 1;

const tokenLanguages = new Set<string>();
const noTokenLanguages = new Set<string>();

// Builtin providers register at activation, only third-party extensions are checked
export function expectsSemanticTokens(languageId: string): boolean {
	if (tokenLanguages.has(languageId)) {
		return true;
	}
	if (noTokenLanguages.has(languageId)) {
		return false;
	}
	return vscode.extensions.all.some(ext => {
		const pkg = ext.packageJSON;
		if (ext.id.startsWith("vscode.") || (!pkg.main && !pkg.browser)) {
			return false;
		}
		return pkg.activationEvents?.includes(`onLanguage:${languageId}`)
			|| pkg.contributes?.languages?.some((lang: { id: string }) => lang.id === languageId);
	});
}

export function giveUpSemanticTokens(languageId: string) {
	if (!tokenLanguages.has(languageId)) {
		noTokenLanguages.add(languageId);
	}
}

// Returns undefined when a provider exists (or may exist) but has no tokens yet.
export async function getMatchableSegments(document: vscode.TextDocument): Promise<TextSegment[] | undefined> {
	const wholeDoc: TextSegment[] = [{ text: document.getText(), offset: 0 }];

	try {
		const legend = await vscode.commands.executeCommand<vscode.SemanticTokensLegend>(
			"vscode.provideDocumentSemanticTokensLegend",
			document.uri
		);
		if (!legend) {
			return undefined;
		}

		// handle certain languague server split comments into various type.
		const kinds = legend.tokenTypes.map(name => /comment/i.test(name) ? COMMENT : /string/i.test(name) ? STRING : undefined);

		// Provider that never marks comments (e.g. TypeScript)
		if (!kinds.includes(COMMENT)) {
			return wholeDoc;
		}

		const tokens = await vscode.commands.executeCommand<vscode.SemanticTokens>(
			"vscode.provideDocumentSemanticTokens",
			document.uri
		);
		if (!tokens || tokens.data.length === 0) {
			return undefined;
		}
		tokenLanguages.add(document.languageId);
		noTokenLanguages.delete(document.languageId);

		const segments: TextSegment[] = [];
		const text = wholeDoc[0].text;
		let prevKind: number | undefined;
		let sawComment = false;
		let line = 0;
		let char = 0;

		for (let i = 0; i < tokens.data.length; i += 5) {
			line += tokens.data[i];
			char = tokens.data[i] > 0 ? tokens.data[i + 1] : char + tokens.data[i + 1];

			const kind = kinds[tokens.data[i + 3]];
			if (kind === undefined) {
				continue;
			}
			sawComment ||= kind === COMMENT;

			const offset = document.offsetAt(new vscode.Position(line, char));
			const token = text.slice(offset, offset + tokens.data[i + 2]);
			const prev = segments.length > 0 ? segments[segments.length - 1] : null;
			const prevEnd = prev ? prev.offset + prev.text.length : -1;
			const gap = prev && offset >= prevEnd ? text.slice(prevEnd, offset) : undefined;

			if (prev && gap !== undefined && (gap === "" || (kind === prevKind && NEXT_LINE.test(gap)))) {
				prev.text += gap + token;
			} else {
				segments.push({ text: token, offset });
			}
			prevKind = kind;
		}

		// Servers often leave comments to TextMate even when the legend lists them, and may tag
		// only parts of strings (Pylance marks just escape sequences like `\n`).
		// Without comment tokens the scan can't be trusted.
		return sawComment ? segments : wholeDoc;
	} catch {
		return wholeDoc;
	}
}
// Leading punctuation `///`, `//!`, `#`, `--`, `*`, `%`, `;;`, `#'` for doc string block
const COMMENT_MARKER = /^\s*([^\p{L}\p{N}\s\\$]+)/u;

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
// strip leading punctuations
export function stripCommentMarkers(tex: string, lineBefore: string): string {
	const marker = lineBefore.match(COMMENT_MARKER)?.[1];
	if (!marker || !tex.includes("\n")) {
		return tex;
	}
	const prefix = new RegExp(`^[ \\t]*${escapeRegExp(marker)} ?`);
	const [first, ...rest] = tex.split("\n");
	if (!rest.every(line => prefix.test(line))) {
		return tex;
	}
	return [first, ...rest.map(line => line.replace(prefix, ""))].join("\n");
}
