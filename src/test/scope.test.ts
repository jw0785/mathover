import * as assert from "assert";
import * as vscode from "vscode";
import { getMatchableSegments, stripCommentMarkers } from "../scope";

suite("stripCommentMarkers", () => {
	test("strips the opening line's marker from every later line", () => {
		assert.strictEqual(stripCommentMarkers("\n    /// \\frac{a}{b}\n    /// ", "    /// "), "\n\\frac{a}{b}\n");
		assert.strictEqual(stripCommentMarkers("\n//! x\n//! ", "//! "), "\nx\n");
		assert.strictEqual(stripCommentMarkers(" a +\n    # b", "    # the sum "), " a +\nb");
		assert.strictEqual(stripCommentMarkers("\n * x\n *\n * ", " * "), "\nx\n\n");
		assert.strictEqual(stripCommentMarkers("\n-- - b\n-- ", "-- "), "\n- b\n");
	});

	test("keeps only the space right after the marker", () => {
		assert.strictEqual(stripCommentMarkers("\n///   x &= 1\n/// ", "/// "), "\n  x &= 1\n");
	});

	test("leaves lines without a shared marker alone", () => {
		// docstring: no marker before the opening `$$`
		assert.strictEqual(stripCommentMarkers("\n    \\frac{a}{b}\n    ", "    "), "\n    \\frac{a}{b}\n    ");
		// opening line's punctuation isn't repeated on every line
		assert.strictEqual(stripCommentMarkers("\n= a\n", "\"\"\""), "\n= a\n");
		assert.strictEqual(stripCommentMarkers("\n/// a\n", "/// "), "\n/// a\n");
	});

	test("leaves single-line matches alone", () => {
		assert.strictEqual(stripCommentMarkers(" # x ", "# "), " # x ");
	});
});

suite("getMatchableSegments", () => {
	const legend = new vscode.SemanticTokensLegend(["comment", "string", "keyword", "xmlDocCommentDelimiter", "xmlDocCommentText"]);
	let registration: vscode.Disposable;
	let splitDocComments = false;

	// One comment token per `//` comment per line, like rust-analyzer sends without multiline tokens.
	suiteSetup(() => {
		registration = vscode.languages.registerDocumentSemanticTokensProvider({ language: "rust" }, {
			provideDocumentSemanticTokens(document) {
				const builder = new vscode.SemanticTokensBuilder(legend);
				for (let line = 0; line < document.lineCount; line++) {
					const text = document.lineAt(line).text;
					const start = text.indexOf("//");
					if (start >= 0 && splitDocComments) {
						builder.push(line, start, 3, 3);
						builder.push(line, start + 3, text.length - start - 3, 4);
					} else if (start >= 0) {
						builder.push(line, start, text.length - start, 0);
					}
				}
				return builder.build();
			},
		}, legend);
	});

	suiteTeardown(() => registration.dispose());

	test("joins line comments on consecutive lines, but not across code or blank lines", async () => {
		const content = "    /// $$\n    /// \\frac{a}{b}\n    /// $$\nfn f() {} // $x$\n\n// $y$\n";
		const document = await vscode.workspace.openTextDocument({ content, language: "rust" });
		const segments = await getMatchableSegments(document);
		assert.deepStrictEqual(segments, [
			{ text: "/// $$\n    /// \\frac{a}{b}\n    /// $$", offset: 4 },
			{ text: "// $x$", offset: content.indexOf("// $x$") },
			{ text: "// $y$", offset: content.indexOf("// $y$") },
		]);
	});

	test("treats every comment-named type as comment, so split doc comments still join", async () => {
		// `///` as docDelimiter, the rest as docText, alternating across lines like C#'s Roslyn
		const content = "/// $$\n/// x\n/// $$\n";
		const document = await vscode.workspace.openTextDocument({ content, language: "rust" });
		splitDocComments = true;
		try {
			assert.deepStrictEqual(await getMatchableSegments(document), [{ text: content.trimEnd(), offset: 0 }]);
		} finally {
			splitDocComments = false;
		}
	});
});
