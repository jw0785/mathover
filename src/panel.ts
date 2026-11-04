import * as vscode from "vscode";

const AUTHOR: vscode.CommentAuthorInformation = { name: "Mathover" };

export interface PanelBlock {
	range: vscode.Range;
	body: string;
	// Failed renders keep the panel's last good body, so a formula mid-edit doesn't flash an error.
	error: boolean;
}

interface Panel {
	thread: vscode.CommentThread;
	body: string;
}

function comment(body: string): vscode.Comment {
	return { body: new vscode.MarkdownString(body), mode: vscode.CommentMode.Preview, author: AUTHOR };
}

// Expanded comment threads are the only stable API that opens real vertical space between editor
// lines. Threads are matched to blocks by order and updated in place: disposing and recreating them
// on every update makes everything below them jump.
export class CommentPanels implements vscode.Disposable {

	private readonly controller = vscode.comments.createCommentController("mathover", "Mathover");
	private readonly panels = new Map<string, Panel[]>();

	sync(uri: vscode.Uri, blocks: PanelBlock[]) {
		const key = uri.toString();
		const previous = this.panels.get(key) ?? [];
		const panels = blocks.map((block, i) => {
			const panel = previous[i];
			if (!panel) {
				return this.create(uri, block);
			}
			if (!panel.thread.range?.isEqual(block.range)) {
				panel.thread.range = block.range;
			}
			if (!block.error && panel.body !== block.body) {
				panel.body = block.body;
				panel.thread.comments = [comment(block.body)];
			}
			return panel;
		});
		previous.slice(blocks.length).forEach(panel => panel.thread.dispose());

		if (panels.length > 0) {
			this.panels.set(key, panels);
		} else {
			this.panels.delete(key);
		}
	}

	threadsOf(uri: vscode.Uri): readonly vscode.CommentThread[] {
		return (this.panels.get(uri.toString()) ?? []).map(panel => panel.thread);
	}

	clear(uri?: vscode.Uri) {
		const keys = uri ? [uri.toString()] : [...this.panels.keys()];
		for (const key of keys) {
			this.panels.get(key)?.forEach(panel => panel.thread.dispose());
			this.panels.delete(key);
		}
	}

	dispose() {
		this.clear();
		this.controller.dispose();
	}

	private create(uri: vscode.Uri, block: PanelBlock): Panel {
		const thread = this.controller.createCommentThread(uri, block.range, [comment(block.body)]);
		thread.canReply = false;
		thread.collapsibleState = vscode.CommentThreadCollapsibleState.Expanded;
		return { thread, body: block.body };
	}

}
