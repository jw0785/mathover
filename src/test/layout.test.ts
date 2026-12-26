import * as assert from "assert";
import * as vscode from "vscode";
import { editorMetrics, visualColumn } from "../layout";

suite("layout", () => {
	test("visualColumn expands tabs to the next tab stop", () => {
		assert.strictEqual(visualColumn("    $$", 4, 4), 4);
		assert.strictEqual(visualColumn("\t$$", 1, 4), 4);
		assert.strictEqual(visualColumn("ab\t$$", 3, 4), 4);
	});

	test("editorMetrics matches the gutter measured with default Linux settings", async function () {
		if (process.platform !== "linux") {
			this.skip();
		}
		const document = await vscode.workspace.openTextDocument({ content: "x\n".repeat(18), language: "python" });
		// Measured in VS Code 1.133 with a comment thread open: glyph margin 19 + line numbers 25 + decorations 39
		assert.strictEqual(editorMetrics(document).contentLeft, 83);
	});
});
