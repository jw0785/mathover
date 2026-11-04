import * as assert from "assert";
import * as vscode from "vscode";
import { CommentPanels, PanelBlock } from "../panel";

const uri = vscode.Uri.parse("untitled:panel-test.py");

function block(line: number, body: string, error = false): PanelBlock {
	return { range: new vscode.Range(line, 0, line + 2, 2), body, error };
}

function bodyOf(thread: vscode.CommentThread): string {
	const body = thread.comments[0].body;
	return typeof body === "string" ? body : body.value;
}

suite("CommentPanels", () => {
	let panels: CommentPanels;

	setup(() => {
		panels = new CommentPanels();
	});

	teardown(() => {
		panels.dispose();
	});

	test("creates an expanded, read-only thread per block", () => {
		panels.sync(uri, [block(0, "a"), block(5, "b")]);
		const threads = panels.threadsOf(uri);
		assert.strictEqual(threads.length, 2);
		for (const thread of threads) {
			assert.strictEqual(thread.canReply, false);
			assert.strictEqual(thread.collapsibleState, vscode.CommentThreadCollapsibleState.Expanded);
		}
		assert.deepStrictEqual(threads.map(bodyOf), ["a", "b"]);
	});

	test("updates threads in place instead of recreating them", () => {
		panels.sync(uri, [block(0, "a")]);
		const [before] = panels.threadsOf(uri);
		panels.sync(uri, [block(3, "changed")]);
		const [after] = panels.threadsOf(uri);
		assert.strictEqual(after, before);
		assert.strictEqual(after.range?.start.line, 3);
		assert.strictEqual(bodyOf(after), "changed");
	});

	test("keeps the last good body while a block fails to render", () => {
		panels.sync(uri, [block(0, "good")]);
		panels.sync(uri, [block(0, "error text", true)]);
		assert.strictEqual(bodyOf(panels.threadsOf(uri)[0]), "good");
	});

	test("disposes threads whose blocks are gone", () => {
		panels.sync(uri, [block(0, "a"), block(5, "b")]);
		panels.sync(uri, [block(0, "a")]);
		assert.strictEqual(panels.threadsOf(uri).length, 1);
		panels.sync(uri, []);
		assert.strictEqual(panels.threadsOf(uri).length, 0);
	});
});
