// MathJax sizes its svg in `ex`. Shown as an image, `ex` resolves against the image's own default
// font rather than the editor's, so pin the size to px. viewBox units are 1/1000 em.
// `padLeftPx` widens the canvas to the left, for places where the image itself can't be styled.
export function svgSizeToPx(svg: string, fontSizePx: number, padLeftPx = 0): string {
	const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1].trim().split(/\s+/).map(Number);
	if (!viewBox || viewBox.length !== 4 || viewBox.some(n => !Number.isFinite(n))) {
		return svg;
	}
	const [x, y, w, h] = viewBox;
	const pad = Math.max(0, padLeftPx) / fontSizePx * 1000;
	const round = (n: number) => +n.toFixed(2);
	const px = (units: number) => `${round(units / 1000 * fontSizePx)}px`;
	return svg
		.replace(/^(<svg\b[^>]*?\s)width="[^"]*"/, `$1width="${px(w + pad)}"`)
		.replace(/^(<svg\b[^>]*?\s)height="[^"]*"/, `$1height="${px(h)}"`)
		.replace(/^(<svg\b[^>]*?\s)viewBox="[^"]*"/, `$1viewBox="${round(x - pad)} ${y} ${round(w + pad)} ${h}"`);
}

export function svgMarkdownImage(svg: string): string {
	return `![](data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")})`;
}
