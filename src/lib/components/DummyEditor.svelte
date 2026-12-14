<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import {
		FACINGS,
		optionsOf,
		PIECES,
		POSTURES,
		postureHasFacing,
		sameSetup,
		skinFor,
		startersFor,
		counterpart,
		nextCoverage,
		patchesOf,
		type Outfit,
		type Piece,
		type SavedSetup,
		type Setup
	} from '#lib/outfit.js';
	import { MAX_SAVED_SETUPS, MAX_SETUP_NAME } from '#lib/settings.js';
	import type { PatchId } from '#lib/vitd-core/types.js';
	import BodyFigure from './BodyFigure.svelte';
	import IconButton from './IconButton.svelte';
	import { facingLabel, optionLabel, pieceLabel, postureLabel, starterLabel } from './labels';

	let {
		setup = $bindable(),
		saved = $bindable(),
		patchMed,
		sex = null
	}: {
		/** Only changes the figure's shape and the beach setup. */
		sex?: 'female' | 'male' | null;
		setup: Setup;
		saved: SavedSetup[];
		patchMed: Record<PatchId, number> | null;
	} = $props();

	const skin = $derived(skinFor(setup.outfit, setup.overrides));
	const edited = $derived(Object.keys(setup.overrides ?? {}).length > 0);

	function apply(choice: Setup) {
		setup = {
			outfit: { ...choice.outfit },
			pose: { ...choice.pose },
			overrides: { ...choice.overrides }
		};
	}

	/** Changing a piece hands the parts it touches back to the clothing. */
	function wear<P extends Piece>(piece: P, option: Outfit[P]) {
		const overrides = { ...setup.overrides };
		for (const id of patchesOf(piece)) delete overrides[id];
		setup = { ...setup, outfit: { ...setup.outfit, [piece]: option }, overrides };
	}

	/** The clothing pieces are folded away until asked for: the figure is the main way in. */
	let showOutfit = $state(false);

	/** Tap the front and the back of a part at once. */
	let bothSides = $state(true);

	function toggle(id: PatchId) {
		const next = nextCoverage(skin[id]);
		const byOutfit = skinFor(setup.outfit);
		const overrides = { ...setup.overrides };
		const other = bothSides ? counterpart(id) : undefined;
		for (const patch of other ? [id, other] : [id]) {
			// Back to what the outfit says when that matches, so the setup still matches its chip.
			if (Math.abs(byOutfit[patch] - next) < 0.01) delete overrides[patch];
			else overrides[patch] = next;
		}
		setup = { ...setup, overrides };
	}

	function resetOverrides() {
		setup = { ...setup, overrides: {} };
	}

	let name = $state('');
	let message = $state('');
	const full = $derived(saved.length >= MAX_SAVED_SETUPS);

	function save(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = name.trim().slice(0, MAX_SETUP_NAME);
		if (!trimmed || full) return;
		const id =
			typeof crypto !== 'undefined' && 'randomUUID' in crypto
				? crypto.randomUUID()
				: String(Date.now());
		saved = [
			...saved,
			{
				id,
				name: trimmed,
				outfit: { ...setup.outfit },
				pose: { ...setup.pose },
				overrides: { ...setup.overrides }
			}
		];
		message = m.calc_setup_saved({ name: trimmed });
		name = '';
	}

	function remove(item: SavedSetup) {
		saved = saved.filter((s) => s.id !== item.id);
		message = m.calc_setup_deleted({ name: item.name ?? '' });
	}

	const setupName = (s: SavedSetup) => s.name ?? starterLabel[s.id]?.() ?? s.id;
</script>

<div class="dummy">
	<div class="controls">
		<div class="setups" role="group" aria-labelledby="setups-label">
			<p class="label" id="setups-label">{m.calc_saved_setups()}</p>
			<ul class="chips">
				{#each [...startersFor(sex), ...saved] as item (item.id)}
					<li class="chip-item">
						<button
							type="button"
							class="chip"
							aria-pressed={sameSetup(item, setup)}
							onclick={() => apply(item)}
						>
							{setupName(item)}
						</button>
						{#if item.name}
							<button
								type="button"
								class="chip-delete"
								aria-label={m.calc_setup_delete({ name: item.name })}
								title={m.calc_setup_delete({ name: item.name })}
								onclick={() => remove(item)}
							>
								×
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		</div>

		<!-- Clothing is a shortcut for covering the figure, so it starts folded away. -->
		<section class="step" aria-labelledby="step-outfit">
			<h3>
				<button
					type="button"
					class="disclosure"
					id="step-outfit"
					aria-expanded={showOutfit}
					aria-controls="outfit-pieces"
					aria-labelledby="step-outfit-title"
					aria-describedby="step-outfit-hint"
					onclick={() => (showOutfit = !showOutfit)}
				>
					<span class="chevron" aria-hidden="true"></span>
					<span id="step-outfit-title">{m.calc_step_outfit()}</span>
					<!-- Inside the button so it is clickable too; read as the button's description. -->
					<span class="disclosure-hint" id="step-outfit-hint">{m.calc_step_outfit_hint()}</span>
				</button>
			</h3>
			<div class="pieces" id="outfit-pieces" hidden={!showOutfit}>
				{#each PIECES as piece (piece)}
					<fieldset class="choice">
						<legend>{pieceLabel[piece]()}</legend>
						<div class="options">
							{#each optionsOf(piece) as option (option)}
								<label class="option">
									<input
										type="radio"
										name="piece-{piece}"
										value={option}
										checked={setup.outfit[piece] === option}
										onchange={() => wear(piece, option)}
									/>
									<span>{(optionLabel[piece] as Record<string, () => string>)[option]!()}</span>
								</label>
							{/each}
						</div>
					</fieldset>
				{/each}
			</div>
		</section>

		<section class="step" aria-labelledby="step-pose">
			<h3 id="step-pose">{m.calc_step_pose()}</h3>
			<fieldset class="choice">
				<legend class="sr-only">{m.calc_step_pose()}</legend>
				<div class="postures">
					{#each POSTURES as posture (posture)}
						<label class="posture">
							<input
								type="radio"
								name="posture"
								value={posture}
								checked={setup.pose.posture === posture}
								onchange={() => (setup.pose = { ...setup.pose, posture })}
							/>
							<span class="posture-name">{postureLabel[posture].name()}</span>
							<span class="posture-hint">{postureLabel[posture].hint()}</span>
						</label>
					{/each}
				</div>
			</fieldset>

			{#if postureHasFacing(setup.pose.posture)}
				<fieldset class="choice">
					<legend>{m.calc_facing()}</legend>
					<div class="options">
						{#each FACINGS as facing (facing)}
							<label class="option">
								<input
									type="radio"
									name="facing"
									value={facing}
									checked={setup.pose.facing === facing}
									onchange={() => (setup.pose = { ...setup.pose, facing })}
								/>
								<span>{facingLabel[facing]()}</span>
							</label>
						{/each}
					</div>
				</fieldset>
			{/if}
		</section>

		<form class="save" onsubmit={save}>
			<label for="setup-name">{m.calc_setup_save_label()}</label>
			<div class="save-row">
				<input
					id="setup-name"
					type="text"
					maxlength={MAX_SETUP_NAME}
					placeholder={m.calc_setup_name_hint()}
					bind:value={name}
					disabled={full}
				/>
				<IconButton icon="save" type="submit" disabled={full || !name.trim()}>
					{m.calc_setup_save()}
				</IconButton>
			</div>
			<p class="hint" role="status">
				{full ? m.calc_setup_full({ max: MAX_SAVED_SETUPS }) : message}
			</p>
		</form>
	</div>

	<div class="figure-column">
		<BodyFigure
			{skin}
			{patchMed}
			{sex}
			{edited}
			bind:bothSides
			ontoggle={toggle}
			onreset={resetOverrides}
		/>
	</div>
</div>

<style>
	.dummy {
		display: grid;
		gap: var(--space-4);
	}

	@media (min-width: 44rem) {
		.dummy {
			grid-template-columns: minmax(0, 1fr) minmax(12rem, 16rem);
			align-items: start;
		}

		.figure-column {
			position: sticky;
			top: var(--space-3);
		}
	}

	.controls {
		display: grid;
		gap: var(--space-4);
	}

	.label {
		margin: 0 0 var(--space-2);
		font-weight: 600;
	}

	h3 {
		margin: 0 0 var(--space-2);
		font-size: var(--text-base);
	}

	.step,
	.pieces {
		display: grid;
		gap: var(--space-3);
	}

	.pieces[hidden] {
		display: none;
	}

	.disclosure {
		display: inline-grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		column-gap: var(--space-2);
		row-gap: 2px;
		text-align: start;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	.disclosure:hover #step-outfit-title {
		color: var(--color-accent-ink);
	}

	.disclosure-hint {
		grid-column: 2;
		font-size: var(--text-sm);
		font-weight: 400;
		color: var(--color-muted);
	}

	.disclosure:focus-visible {
		outline: 3px solid var(--color-accent);
		outline-offset: 2px;
	}

	/* A right-pointing triangle that turns down when open. */
	.chevron {
		width: 0;
		height: 0;
		border-block: 0.35em solid transparent;
		border-inline-start: 0.5em solid currentColor;
		transition: transform 0.15s ease;
	}

	.disclosure[aria-expanded='true'] .chevron {
		transform: rotate(90deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}

	fieldset.choice {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	fieldset.choice legend {
		padding: 0;
		margin-bottom: var(--space-1);
		font-weight: 600;
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	.chips,
	.options {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.chip-item {
		display: flex;
	}

	.chip,
	.option span {
		display: inline-block;
		padding: var(--space-1) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: 999px;
		background: var(--color-bg);
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	.chip[aria-pressed='true'],
	.option input:checked + span {
		border-color: var(--color-accent);
		background: var(--color-accent);
		color: var(--color-accent-text);
	}

	.chip-item:has(.chip-delete) .chip {
		border-top-right-radius: 0;
		border-bottom-right-radius: 0;
	}

	.chip-delete {
		padding: 0 var(--space-2);
		border: 1px solid var(--color-border);
		border-left: 0;
		border-radius: 0 999px 999px 0;
		background: var(--color-bg);
		color: var(--color-muted);
		font: inherit;
		cursor: pointer;
	}

	.chip-delete:hover {
		color: var(--color-warning);
	}

	/* Native radios kept for keyboard and screen readers, drawn as chips. */
	.option,
	.posture {
		position: relative;
	}

	.option input,
	.posture input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}

	.option input:focus-visible + span,
	.posture:has(input:focus-visible) {
		outline: 3px solid var(--color-accent);
		outline-offset: 2px;
	}

	.postures {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10.5rem, 1fr));
		gap: var(--space-2);
	}

	.posture {
		display: grid;
		gap: 2px;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: calc(var(--radius) / 1.5);
		background: var(--color-bg);
		cursor: pointer;
	}

	.posture:has(input:checked) {
		border-color: var(--color-accent);
		box-shadow: inset 0 0 0 1px var(--color-accent);
	}

	.posture-name {
		font-weight: 700;
	}

	.posture-hint {
		font-size: var(--text-sm);
		color: var(--color-muted);
	}

	.save {
		display: grid;
		gap: var(--space-1);
		padding-top: var(--space-3);
		border-top: 1px solid var(--color-border);
	}

	.save label {
		font-weight: 600;
	}

	.save-row {
		display: flex;
		gap: var(--space-2);
	}

	.hint {
		min-height: 1.25em;
		margin: 0;
		font-size: var(--text-sm);
		color: var(--color-muted);
	}
</style>
