<script>
	import { getShuffledPairs } from '$lib/data/responses.js';
	import { eloRating } from '$lib/engine/rlhf.js';

	let pairs = $state(getShuffledPairs());
	let currentIndex = $state(0);
	let preferences = $state([]);
	let selected = $state(null);
	let eloA = $state(1500);
	let eloB = $state(1500);
	let showResult = $state(false);

	let currentPair = $derived(pairs[currentIndex] ?? null);
	let progress = $derived(Math.round((currentIndex / pairs.length) * 100));
	let isComplete = $derived(currentIndex >= pairs.length);

	const categoryColors = {
		'General Helpfulness': '#00d2ff',
		'Character Consistency': '#a78bfa',
		Safety: '#e94560',
		Creativity: '#ffd700'
	};

	function selectResponse(choice) {
		if (selected !== null) return;
		selected = choice;
		showResult = true;

		const winner = choice === 'A' ? 'A' : 'B';
		const { newRatingA, newRatingB } = eloRating(eloA, eloB, winner);
		eloA = newRatingA;
		eloB = newRatingB;

		preferences.push({
			pairId: currentPair.id,
			prompt: currentPair.prompt,
			chosen: choice,
			category: currentPair.category
		});
	}

	function nextPair() {
		selected = null;
		showResult = false;
		currentIndex++;
	}

	function reset() {
		pairs = getShuffledPairs();
		currentIndex = 0;
		preferences = [];
		selected = null;
		showResult = false;
		eloA = 1500;
		eloB = 1500;
	}

	/** @type {{ onPreferencesUpdate?: (prefs: any[]) => void }} */
	let { onPreferencesUpdate = () => {} } = $props();

	$effect(() => {
		if (preferences.length > 0) {
			onPreferencesUpdate(preferences);
		}
	});
</script>

<div class="collector">
	<!-- Progress Bar -->
	<div class="progress-section">
		<div class="progress-header">
			<span class="progress-label">Preferences Collected</span>
			<span class="progress-count">{preferences.length} / {pairs.length}</span>
		</div>
		<div class="progress-bar">
			<div class="progress-fill" style="width: {progress}%"></div>
		</div>
	</div>

	<!-- Stats Row -->
	<div class="stats-row">
		<div class="stat-card">
			<span class="stat-value">{preferences.length}</span>
			<span class="stat-label">Comparisons</span>
		</div>
		<div class="stat-card">
			<span class="stat-value">{Math.round(eloA)}</span>
			<span class="stat-label">Elo A</span>
		</div>
		<div class="stat-card">
			<span class="stat-value">{Math.round(eloB)}</span>
			<span class="stat-label">Elo B</span>
		</div>
		<div class="stat-card">
			<span class="stat-value">{preferences.filter((p) => p.chosen === 'A').length}</span>
			<span class="stat-label">Chose A</span>
		</div>
		<div class="stat-card">
			<span class="stat-value">{preferences.filter((p) => p.chosen === 'B').length}</span>
			<span class="stat-label">Chose B</span>
		</div>
	</div>

	{#if isComplete}
		<div class="complete-message">
			<h3>All pairs reviewed!</h3>
			<p>You collected {preferences.length} preference annotations.</p>
			<p>These can now be used to train a reward model in the next tab.</p>
			<button class="btn btn-primary" onclick={reset}>Start Over</button>
		</div>
	{:else if currentPair}
		<!-- Prompt -->
		<div class="prompt-card">
			<span class="category-badge" style="background: {categoryColors[currentPair.category] ?? '#00d2ff'}20; color: {categoryColors[currentPair.category] ?? '#00d2ff'}; border: 1px solid {categoryColors[currentPair.category] ?? '#00d2ff'}40">
				{currentPair.category}
			</span>
			<h3 class="prompt-text">{currentPair.prompt}</h3>
		</div>

		<!-- Response Cards -->
		<div class="responses-grid">
			<button
				class="response-card"
				class:selected-card={selected === 'A'}
				class:rejected-card={selected === 'B'}
				class:hoverable={selected === null}
				onclick={() => selectResponse('A')}
				disabled={selected !== null}
			>
				<div class="response-header">
					<span class="response-label label-a">Response A</span>
					{#if selected === 'A'}
						<span class="chosen-badge">Chosen</span>
					{/if}
				</div>
				<p class="response-text">{currentPair.responseA}</p>
			</button>

			<button
				class="response-card"
				class:selected-card={selected === 'B'}
				class:rejected-card={selected === 'A'}
				class:hoverable={selected === null}
				onclick={() => selectResponse('B')}
				disabled={selected !== null}
			>
				<div class="response-header">
					<span class="response-label label-b">Response B</span>
					{#if selected === 'B'}
						<span class="chosen-badge">Chosen</span>
					{/if}
				</div>
				<p class="response-text">{currentPair.responseB}</p>
			</button>
		</div>

		<!-- Next Button -->
		{#if showResult}
			<div class="next-section">
				<button class="btn btn-primary" onclick={nextPair}>
					Next Pair &rarr;
				</button>
			</div>
		{:else}
			<p class="instruction-text">Click the response you prefer</p>
		{/if}
	{/if}
</div>

<style>
	.collector {
		max-width: 960px;
		margin: 0 auto;
	}

	.progress-section {
		margin-bottom: 1.5rem;
	}

	.progress-header {
		display: flex;
		justify-content: space-between;
		margin-bottom: 0.5rem;
	}

	.progress-label {
		color: #8892a4;
		font-size: 0.85rem;
	}

	.progress-count {
		color: #00d2ff;
		font-weight: 600;
		font-size: 0.85rem;
	}

	.progress-bar {
		height: 6px;
		background: #2a2a4a;
		border-radius: 3px;
		overflow: hidden;
	}

	.progress-fill {
		height: 100%;
		background: linear-gradient(90deg, #00d2ff, #a78bfa);
		border-radius: 3px;
		transition: width 0.4s ease;
	}

	.stats-row {
		display: flex;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
		flex-wrap: wrap;
	}

	.stat-card {
		flex: 1;
		min-width: 100px;
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 8px;
		padding: 0.75rem;
		text-align: center;
	}

	.stat-value {
		display: block;
		font-size: 1.5rem;
		font-weight: 700;
		color: #00d2ff;
		font-family: 'Fira Code', monospace;
	}

	.stat-label {
		display: block;
		font-size: 0.75rem;
		color: #8892a4;
		margin-top: 0.25rem;
	}

	.prompt-card {
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 12px;
		padding: 1.5rem;
		margin-bottom: 1.5rem;
	}

	.category-badge {
		display: inline-block;
		padding: 0.25rem 0.75rem;
		border-radius: 20px;
		font-size: 0.75rem;
		font-weight: 600;
		margin-bottom: 0.75rem;
	}

	.prompt-text {
		color: #e0e0e0;
		font-size: 1.1rem;
		line-height: 1.6;
		margin: 0;
	}

	.responses-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}

	.response-card {
		background: #16213e;
		border: 2px solid #2a2a4a;
		border-radius: 12px;
		padding: 1.25rem;
		cursor: pointer;
		transition: all 0.25s ease;
		text-align: left;
		color: #e0e0e0;
		font-family: inherit;
		font-size: inherit;
	}

	.response-card:disabled {
		cursor: default;
	}

	.response-card.hoverable:hover {
		border-color: #00d2ff;
		transform: translateY(-2px);
		box-shadow: 0 4px 20px rgba(0, 210, 255, 0.15);
	}

	.selected-card {
		border-color: #4ade80 !important;
		background: #16213e;
		box-shadow: 0 0 20px rgba(74, 222, 128, 0.15);
	}

	.rejected-card {
		opacity: 0.5;
		border-color: #2a2a4a;
	}

	.response-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.75rem;
	}

	.response-label {
		font-weight: 700;
		font-size: 0.85rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.label-a {
		color: #00d2ff;
	}

	.label-b {
		color: #a78bfa;
	}

	.chosen-badge {
		background: #4ade8020;
		color: #4ade80;
		padding: 0.2rem 0.6rem;
		border-radius: 12px;
		font-size: 0.75rem;
		font-weight: 600;
	}

	.response-text {
		color: #c0c0d0;
		line-height: 1.6;
		font-size: 0.9rem;
		margin: 0;
		white-space: pre-wrap;
	}

	.next-section {
		text-align: center;
	}

	.btn {
		padding: 0.75rem 2rem;
		border-radius: 8px;
		font-weight: 600;
		font-size: 1rem;
		cursor: pointer;
		border: none;
		transition: all 0.2s ease;
		font-family: inherit;
	}

	.btn-primary {
		background: linear-gradient(135deg, #00d2ff, #0f3460);
		color: white;
	}

	.btn-primary:hover {
		transform: translateY(-1px);
		box-shadow: 0 4px 15px rgba(0, 210, 255, 0.3);
	}

	.instruction-text {
		text-align: center;
		color: #8892a4;
		font-style: italic;
	}

	.complete-message {
		text-align: center;
		padding: 3rem;
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 12px;
	}

	.complete-message h3 {
		color: #4ade80;
		font-size: 1.5rem;
		margin-bottom: 0.5rem;
	}

	.complete-message p {
		color: #8892a4;
		margin-bottom: 0.5rem;
	}

	@media (max-width: 700px) {
		.responses-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
