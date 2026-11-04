// MathJax sizes its svg in `ex`. Shown as an image, `ex` resolves against the image's own default
// font rather than the editor's, so pin the size to px. viewBox units are 1/1000 em.
export function svgSizeToPx(svg: string, fontSizePx: number): string {
	const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1].trim().split(/\s+/).map(Number);
	if (!viewBox || viewBox.length !== 4 || viewBox.some(n => !Number.isFinite(n))) {
		return svg;
	}
	const px = (units: number) => `${+(units / 1000 * fontSizePx).toFixed(2)}px`;
	return svg
		.replace(/^(<svg\b[^>]*?\s)width="[^"]*"/, `$1width="${px(viewBox[2])}"`)
		.replace(/^(<svg\b[^>]*?\s)height="[^"]*"/, `$1height="${px(viewBox[3])}"`);
}

export function svgMarkdownImage(svg: string): string {
	return `![](data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")})`;
}
