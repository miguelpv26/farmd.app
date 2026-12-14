<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import type { PatchId } from '#lib/vitd-core/types.js';
	import { patchLabel } from './labels';

	let {
		skin,
		patchMed,
		sex = null,
		edited = false,
		bothSides = $bindable(true),
		ontoggle,
		onreset
	}: {
		/** Uncovered share of each patch, 0–1. */
		skin: Record<PatchId, number>;
		/** Session sunburn dose per patch as a fraction of MED; null before the first result. */
		patchMed: Record<PatchId, number> | null;
		/** Narrower shoulders and waist for a female figure. */
		sex?: 'female' | 'male' | null;
		/** Whether any part was covered or uncovered by hand. */
		edited?: boolean;
		/** Whether a tap covers the front and the back of a part together. */
		bothSides?: boolean;
		/** Tapping a part covers it if mostly bare, and uncovers it otherwise. */
		ontoggle?: (id: PatchId) => void;
		onreset?: () => void;
	} = $props();

	type Shape =
		| { kind: 'rect'; x: number; y: number; w: number; h: number }
		| { kind: 'path'; d: string; y0: number; y1: number };

	/**
	 * The figure is pixel art: every edge sits on a grid of PX viewBox units (one figure is
	 * 40 pixels wide), and the SVG renders with crisp edges.
	 */
	const PX = 3;
	const snap = (v: number) => Math.round(v / PX) * PX;

	/**
	 * One block of a body part, already on the grid. A rounded block loses one pixel at each
	 * corner, the pixel-art way of rounding; small blocks stay square.
	 */
	function block(x0: number, y0: number, x1: number, y1: number, rounded: boolean): Shape {
		if (!rounded || x1 - x0 < 4 * PX || y1 - y0 < 4 * PX) {
			return { kind: 'rect', x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
		}
		const p = PX;
		return {
			kind: 'path',
			d:
				`M${x0 + p},${y0}H${x1 - p}V${y0 + p}H${x1}V${y1 - p}H${x1 - p}V${y1}` +
				`H${x0 + p}V${y1 - p}H${x0}V${y0 + p}H${x0 + p}Z`,
			y0,
			y1
		};
	}

	/** A block from the figure's design proportions; `r` (corner radius) ≥ 5 rounds it. */
	const rect = (x: number, y: number, w: number, h: number, r = 6): Shape =>
		block(snap(x), snap(y), snap(x + w), snap(y + h), r >= 5);

	/**
	 * Left and right copies of a limb part (the figure is symmetric about x = 60). The width
	 * snaps on its own, so limbs of one design width get one pixel width wherever they sit;
	 * snapping both edges could turn 13 units into 4 pixels on the upper arm but 5 on the forearm.
	 */
	function pair(x: number, y: number, w: number, h: number, r = 6): Shape[] {
		const [x0, y0, y1] = [snap(x), snap(y), snap(y + h)];
		const x1 = x0 + snap(w);
		return [block(x0, y0, x1, y1, r >= 5), block(120 - x1, y0, 120 - x0, y1, r >= 5)];
	}

	/** Half-widths, in pixels, of the rows of a pixel-art circle 12 pixels across: the head. */
	const HEAD_ROWS = [2, 4, 5, 5, 6, 6, 6, 6, 5, 5, 4, 2];

	/** The outline of some head rows as one stepped path (one shape, so no seams between rows). */
	function headRows(top: number, rows: readonly number[]): Shape {
		const y = (i: number) => top + i * PX;
		const half = (i: number) => rows[i]! * PX;
		let d = `M${60 - half(0)},${y(0)}H${60 + half(0)}`;
		for (let i = 0; i < rows.length; i++) {
			d += `V${y(i + 1)}`;
			if (i + 1 < rows.length) d += `H${60 + half(i + 1)}`;
		}
		d += `H${60 - half(rows.length - 1)}`;
		for (let i = rows.length - 1; i >= 0; i--) {
			d += `V${y(i)}`;
			if (i > 0) d += `H${60 - half(i - 1)}`;
		}
		return { kind: 'path', d: `${d}Z`, y0: top, y1: y(rows.length) };
	}

	/** Chest, waist and arm proportions by figure; the head, hips, legs and feet are shared. */
	function layout(female: boolean): { front: [PatchId, Shape[]][]; back: [PatchId, Shape[]][] } {
		const head = (shape: Shape): [PatchId, Shape[]] => ['scalp', [shape]];
		const torso = female
			? { chest: rect(38, 54, 44, 40, 11), waist: rect(42, 94, 36, 36, 6) }
			: { chest: rect(36, 54, 48, 40, 9), waist: rect(38, 94, 44, 36, 4) };
		/** The hips, as wide as the legs below them, front and back. */
		const hips = (r: number) => rect(39, 130, 42, 13, r);
		const armX = female ? 23 : 21;
		const limbs = (side: 'Front' | 'Back'): [PatchId, Shape[]][] => [
			[`upperArms${side}`, pair(armX, 56, 13, 40)],
			// Forearms and hands hang straight under the upper arms, on the same pixel column.
			[`forearms${side}`, pair(armX, 97, 13, 36)],
			[`hands${side}`, pair(armX, 134, 13, 16, 6)],
			// Thighs and shins on one 6-pixel column.
			[`thighs${side}`, pair(39, 143, 18, 58, 7)],
			[`lowerLegs${side}`, pair(39, 202, 18, 56, 6)]
		];
		return {
			front: [
				// The front of the head splits in two: hair or a hat on top, the face below.
				head(headRows(3, HEAD_ROWS.slice(0, 6))),
				['face', [headRows(21, HEAD_ROWS.slice(6))]],
				['neckFront', [rect(53, 45, 14, 10, 3)]],
				['chest', [torso.chest]],
				['abdomen', [torso.waist]],
				// Rounded corners give her hips a curve; his stay square in front.
				['groin', [hips(female ? 6 : 0)]],
				...limbs('Front'),
				['feetTop', pair(37, 259, 21, 10, 5)]
			],
			back: [
				head(headRows(9, HEAD_ROWS)),
				['neckBack', [rect(53, 45, 14, 10, 3)]],
				// The back of the trunk has the front's outline: the bum behind the groin.
				['upperBack', [torso.chest]],
				['lowerBack', [torso.waist]],
				['buttocks', [hips(6)]],
				...limbs('Back'),
				['soles', pair(37, 259, 21, 10, 5)]
			]
		};
	}

	const views = $derived(layout(sex === 'female'));

	type Mark = { x: number; y: number; w: number; h: number };

	/** One mark of `w` × `h` pixels, its top-left corner at (x, y) in figure units. */
	const mark = (x: number, y: number, w = 1, h = 1): Mark => ({ x, y, w: w * PX, h: h * PX });
	/** A mark and its mirror image across the figure's middle (x = 60). */
	const mirrored = (x: number, y: number, w = 1, h = 1): Mark[] => [
		mark(x, y, w, h),
		mark(120 - x - w * PX, y, w, h)
	];
	/**
	 * Single pixels on the middle line sit half a pixel off the grid, since x = 60 is a
	 * grid line: there is no centred pixel otherwise.
	 */
	const MIDDLE = 60 - PX / 2;

	/**
	 * Small details that tell the front from the back: a face, nipples, a belly button,
	 * genitals and kneecaps in front, the bum's cleft behind. Each belongs to a part, drawn
	 * over its skin and under its clothing, so covering the part hides them. The parts they
	 * sit on have the same heights in both figures; only the chest and groin marks differ.
	 */
	function marks(female: boolean): Record<'front' | 'back', Partial<Record<PatchId, Mark[]>>> {
		const nipples = mirrored(45, 69);
		return {
			front: {
				face: [...mirrored(51, 24), mark(57, 30, 2)],
				chest: female
					? [
							...nipples,
							// A shade under each breast, curving up on the outer side only: rising on both
							// sides too, it read as a smile under the nipple.
							...mirrored(39, 75),
							...mirrored(42, 78, 3)
						]
					: nipples,
				abdomen: [mark(MIDDLE, 111)],
				// A short cleft for her. For him, a pouch: a U open at the top, three pixels wide,
				// so centred like the cleft, half a pixel off the grid.
				groin: female
					? [mark(MIDDLE, 135, 1, 3)]
					: [...mirrored(MIDDLE - PX, 132, 1, 2), mark(MIDDLE, 138)],
				lowerLegsFront: mirrored(45, 207, 2)
			},
			back: {
				// Ends a row above the bottom, so swimwear that leaves some of the bum bare hides it.
				buttocks: [mark(MIDDLE, 132, 1, 3)]
			}
		};
	}

	const MARKS = $derived(marks(sex === 'female'));

	/** Colour scale from untouched skin to sunburn (fraction of MED received). */
	const STOPS: [number, [number, number, number]][] = [
		[0, [243, 217, 177]],
		[0.25, [247, 196, 108]],
		[0.5, [243, 146, 55]],
		[0.75, [228, 87, 46]],
		[1, [164, 22, 26]]
	];

	function heat(med: number): string {
		const v = Math.max(0, Math.min(1, med));
		for (let i = 1; i < STOPS.length; i++) {
			const [v1, c1] = STOPS[i]!;
			if (v <= v1) {
				const [v0, c0] = STOPS[i - 1]!;
				const t = (v - v0) / (v1 - v0);
				const mix = c0.map((c, k) => Math.round(c + (c1[k]! - c) * t));
				return `rgb(${mix.join(',')})`;
			}
		}
		return `rgb(${STOPS[STOPS.length - 1]![1].join(',')})`;
	}

	/** Vertical extent of a part, so clothing can cover it from the top down. */
	function extent(shapes: Shape[]): [number, number] {
		let top = Infinity;
		let bottom = -Infinity;
		for (const sh of shapes) {
			const [a, b] = sh.kind === 'rect' ? [sh.y, sh.y + sh.h] : [sh.y0, sh.y1];
			top = Math.min(top, a);
			bottom = Math.max(bottom, b);
		}
		return [top, bottom];
	}

	const percent = $derived(
		new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 0 })
	);

	/**
	 * A part's name and state, as its tooltip and its accessible name: how covered it is
	 * (the same thresholds as a tap, see nextCoverage) and, once there is a result, its UV.
	 */
	function describe(id: PatchId): string {
		const part = patchLabel[id]();
		const bare = skin[id] ?? 0;
		if (bare < 0.25) return m.figure_patch_covered({ part });
		const state = bare < 0.75 ? m.figure_patch_half({ part }) : m.figure_patch_uncovered({ part });
		if (!patchMed) return state;
		return `${state}, ${m.figure_patch_dose({ percent: percent.format(patchMed[id]) })}`;
	}

	function onkey(event: KeyboardEvent, id: PatchId) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			ontoggle?.(id);
		}
	}

	/** Uncovered parts, most exposed first, for the text alternative. */
	const ranked = $derived(
		patchMed
			? (Object.keys(patchMed) as PatchId[])
					.filter((id) => (skin[id] ?? 0) >= 0.05)
					.sort((a, b) => patchMed[b] - patchMed[a])
			: []
	);
</script>

{#snippet shape(sh: Shape, fill: string, extra?: string)}
	{#if sh.kind === 'rect'}
		<rect class={extra} x={sh.x} y={sh.y} width={sh.w} height={sh.h} {fill} />
	{:else}
		<path class={extra} d={sh.d} {fill} />
	{/if}
{/snippet}

{#snippet part(view: 'front' | 'back', id: PatchId, shapes: Shape[])}
	{@const covered = 1 - (skin[id] ?? 0)}
	{@const fill = patchMed ? heat(patchMed[id]) : heat(0)}
	{@const [top, bottom] = extent(shapes)}
	{@const clipId = `clip-${view}-${id}`}
	<g
		class="part"
		role="button"
		tabindex="0"
		aria-label={describe(id)}
		onclick={() => ontoggle?.(id)}
		onkeydown={(e) => onkey(e, id)}
	>
		<title>{describe(id)}</title>
		{#each shapes as sh, i (i)}{@render shape(sh, fill)}{/each}
		{#each MARKS[view][id] ?? [] as mk, i (i)}
			<rect class="mark" x={mk.x} y={mk.y} width={mk.w} height={mk.h} />
		{/each}
		{#if covered > 0.05}
			<!-- Clothing covers the part from the top down: sleeves, shorts and brims all end partway,
			     on a whole pixel row. The extra unit each side keeps the outline stroke inside. -->
			<clipPath id={clipId}>
				<rect
					x="-10"
					y={top - 1}
					width="140"
					height={Math.max(PX, snap((bottom - top) * Math.min(1, covered))) +
						(covered >= 1 ? 2 : 1)}
				/>
			</clipPath>
			<g clip-path="url(#{clipId})">
				{#each shapes as sh, i (i)}{@render shape(sh, 'url(#cloth)', 'cloth')}{/each}
			</g>
		{/if}
	</g>
{/snippet}

<div class="figure-wrap">
	<figure class="figure">
		<svg
			viewBox="0 0 270 300"
			shape-rendering="crispEdges"
			role="group"
			aria-labelledby="figure-title"
			aria-describedby="figure-instructions"
		>
			<title id="figure-title">{m.figure_label()}</title>
			<!-- Not shown on screen: pointing and tapping make it obvious, a screen reader can't. -->
			<desc id="figure-instructions">{m.figure_instructions()}</desc>
			<defs>
				<!-- Clothing: a pixel checkerboard (dither), aligned with the figure's grid. -->
				<pattern id="cloth" width={PX * 2} height={PX * 2} patternUnits="userSpaceOnUse">
					<rect width={PX * 2} height={PX * 2} class="cloth-base" />
					<rect width={PX} height={PX} class="cloth-dot" />
					<rect x={PX} y={PX} width={PX} height={PX} class="cloth-dot" />
				</pattern>
			</defs>
			<g transform="translate(5,8)">
				{#each views.front as [id, shapes] (id)}{@render part('front', id, shapes)}{/each}
				<text x="60" y="288" class="view-label">{m.figure_front()}</text>
			</g>
			<g transform="translate(145,8)">
				{#each views.back as [id, shapes] (id)}{@render part('back', id, shapes)}{/each}
				<text x="60" y="288" class="view-label">{m.figure_back()}</text>
			</g>
		</svg>

		<figcaption>
			<label class="sides">
				<input type="checkbox" bind:checked={bothSides} />
				{m.figure_both_sides()}
			</label>
			{#if edited}
				<button type="button" class="reset" onclick={() => onreset?.()}>{m.figure_reset()}</button>
			{/if}
			<span class="legend-title">{m.figure_legend_uv()}</span>
			<span class="scale">
				<span>{m.figure_low()}</span>
				<span class="gradient" aria-hidden="true"></span>
				<span>{m.figure_burn()}</span>
			</span>
			<span class="covered">
				<span class="swatch" aria-hidden="true"></span>{m.figure_legend_covered()}
			</span>
		</figcaption>
	</figure>

	{#if ranked.length}
		<details class="list">
			<summary>{m.figure_list()}</summary>
			<ul>
				{#each ranked as id (id)}
					<li>
						<span>{patchLabel[id]()}</span>
						<span>{percent.format(patchMed![id])}</span>
					</li>
				{/each}
			</ul>
		</details>
	{/if}
</div>

<style>
	.figure-wrap {
		display: grid;
		gap: var(--space-3);
	}

	.figure {
		margin: 0;
		display: grid;
		gap: var(--space-3);
	}

	svg {
		width: 100%;
		max-width: 22rem;
		margin-inline: auto;
		display: block;
	}

	.part rect,
	.part path {
		stroke: var(--color-bg);
		stroke-width: 1.5;
		transition: fill 0.25s ease;
	}

	.part {
		cursor: pointer;
		outline: none;
	}

	.part:focus-visible rect,
	.part:focus-visible path {
		stroke: var(--color-accent);
		stroke-width: 3;
	}

	.sides {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-weight: 400;
		color: var(--color-text);
		cursor: pointer;
	}

	.reset {
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--color-accent-ink);
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}

	.part:hover rect,
	.part:hover path {
		stroke: var(--color-text);
	}

	/* Face, nipples and the rest: a translucent brown that reads on every heat colour.
	   No outline, whatever the part's state. */
	.part .mark,
	.part:hover .mark,
	.part:focus-visible .mark {
		fill: rgb(70 35 20 / 0.55);
		stroke: none;
		transition: none;
	}

	.cloth-base {
		fill: var(--figure-cloth, #6b7f99);
	}

	.cloth-dot {
		fill: var(--figure-cloth-line, #4f6077);
	}

	.view-label {
		fill: var(--color-muted);
		font-size: 11px;
		text-anchor: middle;
	}

	figcaption {
		display: grid;
		gap: var(--space-2);
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	.legend-title {
		font-weight: 600;
		color: var(--color-text);
	}

	.scale {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* The UV scale as five pixel blocks (the figure's colour stops), not a smooth blend. */
	.gradient {
		flex: 1;
		height: 0.75rem;
		background: linear-gradient(
			to right,
			rgb(243, 217, 177) 0 20%,
			rgb(247, 196, 108) 20% 40%,
			rgb(243, 146, 55) 40% 60%,
			rgb(228, 87, 46) 60% 80%,
			rgb(164, 22, 26) 80% 100%
		);
	}

	.covered {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	/* The clothing's pixel checkerboard, 4 px squares. */
	.swatch {
		width: 1rem;
		height: 1rem;
		background: repeating-conic-gradient(
				var(--figure-cloth-line, #4f6077) 0 25%,
				var(--figure-cloth, #6b7f99) 0 50%
			)
			0 0 / 8px 8px;
	}

	.list summary {
		cursor: pointer;
		color: var(--color-accent-ink);
		font-size: var(--text-sm);
	}

	.list ul {
		margin: var(--space-2) 0 0;
		padding: 0;
		list-style: none;
		font-size: var(--text-sm);
	}

	.list li {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
		padding: 2px 0;
		border-bottom: 1px solid var(--color-border);
	}

	@media (prefers-reduced-motion: reduce) {
		.part rect,
		.part path {
			transition: none;
		}
	}
</style>
