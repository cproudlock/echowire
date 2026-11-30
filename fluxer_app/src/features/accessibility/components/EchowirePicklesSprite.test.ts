// SPDX-License-Identifier: AGPL-3.0-or-later

import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {inflateSync} from 'node:zlib';
import {describe, expect, it} from 'vitest';

// Echowire: the cursor cat is Pickles, an orange cat (fur #F28C28, black outline). Upstream
// replaced neko.png with a new sheet on 2026-11-05 (#3733) and the merge took it as is, so
// Pickles turned white again for weeks. Any new upstream sheet must be recoloured: light fur
// becomes #F28C28 and the outline snaps to black. This test fails until that is done.

const SHEET = fileURLToPath(new URL('../../../media/images/neko.png', import.meta.url));
const ORANGE = [242, 140, 40] as const;

function paeth(a: number, b: number, c: number): number {
	const p = a + b - c;
	const pa = Math.abs(p - a);
	const pb = Math.abs(p - b);
	const pc = Math.abs(p - c);
	if (pa <= pb && pa <= pc) return a;
	return pb <= pc ? b : c;
}

interface Header {
	width: number;
	height: number;
	depth: number;
	colourType: number;
	interlace: number;
}

function decodeRgba(png: Buffer): {header: Header; pixels: Uint8Array} {
	let offset = 8;
	let header: Header = {width: 0, height: 0, depth: 0, colourType: 0, interlace: 0};
	const idat: Array<Buffer> = [];
	while (offset + 8 <= png.length) {
		const length = png.readUInt32BE(offset);
		const type = png.toString('ascii', offset + 4, offset + 8);
		if (type === 'IEND') break;
		const data = png.subarray(offset + 8, offset + 8 + length);
		if (type === 'IHDR') {
			header = {
				width: data.readUInt32BE(0),
				height: data.readUInt32BE(4),
				depth: data[8],
				colourType: data[9],
				interlace: data[12],
			};
		}
		if (type === 'IDAT') idat.push(data);
		offset += 12 + length;
	}
	const {width, height} = header;
	const raw = inflateSync(Buffer.concat(idat));
	const stride = width * 4;
	const pixels = new Uint8Array(height * stride);
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)];
		for (let x = 0; x < stride; x++) {
			const value = raw[y * (stride + 1) + 1 + x];
			const left = x >= 4 ? pixels[y * stride + x - 4] : 0;
			const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
			const upLeft = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0;
			const predictors = [0, left, up, (left + up) >> 1, paeth(left, up, upLeft)];
			pixels[y * stride + x] = (value + (predictors[filter] ?? 0)) & 0xff;
		}
	}
	return {header, pixels};
}

describe('Pickles is an orange cat', () => {
	const {header, pixels} = decodeRgba(readFileSync(SHEET));

	it('is stored as 8-bit RGBA, the only format this check reads', () => {
		expect({depth: header.depth, colourType: header.colourType, interlace: header.interlace}).toEqual({
			depth: 8,
			colourType: 6,
			interlace: 0,
		});
	});

	it('has no light fur that is not Pickles orange', () => {
		let orange = 0;
		let wrong = 0;
		for (let i = 0; i < header.width * header.height * 4; i += 4) {
			if (pixels[i + 3] === 0) continue;
			const r = pixels[i];
			const g = pixels[i + 1];
			const b = pixels[i + 2];
			if (r === ORANGE[0] && g === ORANGE[1] && b === ORANGE[2]) orange++;
			else if (r + g + b > 384) wrong++;
		}
		expect(wrong).toBe(0);
		expect(orange).toBeGreaterThan(1000);
	});
});
