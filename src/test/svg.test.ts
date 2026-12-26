import * as assert from "assert";
import { svgSizeToPx } from "../svg";

const FRACTION = "<svg style=\"vertical-align: -0.798ex;\" xmlns=\"http://www.w3.org/2000/svg\" width=\"1.842ex\" height=\"2.395ex\" viewBox=\"0 -705.8 814.1 1058.6\"><rect width=\"3\" height=\"4\"/></svg>";

suite("svgSizeToPx", () => {
	test("sizes the root svg from its viewBox and the font size", () => {
		const out = svgSizeToPx(FRACTION, 14);
		assert.match(out, /^<svg [^>]*width="11.4px"/);
		assert.match(out, /^<svg [^>]*height="14.82px"/);
	});

	test("pads the canvas on the left without moving the formula", () => {
		const out = svgSizeToPx(FRACTION, 14, 28);
		// 28px at 14px/em = 2000 viewBox units
		assert.match(out, /^<svg [^>]*width="39.4px"/);
		assert.match(out, /^<svg [^>]*viewBox="-2000 -705.8 2814.1 1058.6"/);
	});

	test("leaves nested elements alone", () => {
		assert.match(svgSizeToPx(FRACTION, 14), /<rect width="3" height="4"\/>/);
	});

	test("returns the input unchanged without a usable viewBox", () => {
		const svg = "<svg width=\"1ex\" height=\"1ex\"></svg>";
		assert.strictEqual(svgSizeToPx(svg, 14), svg);
	});
});
