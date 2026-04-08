<script>
	import { onMount } from 'svelte';
	import { simulateRewardTraining } from '$lib/engine/rlhf.js';

	let chartContainer = $state(null);
	let accChartContainer = $state(null);
	let isTraining = $state(false);
	let trainingComplete = $state(false);
	let history = $state([]);
	let displayedHistory = $state([]);
	let epochs = $state(50);
	let currentEpoch = $state(0);
	let d3Module = $state(null);

	let finalLoss = $derived(
		displayedHistory.length > 0 ? displayedHistory[displayedHistory.length - 1].loss : 0
	);
	let finalAccuracy = $derived(
		displayedHistory.length > 0 ? displayedHistory[displayedHistory.length - 1].accuracy : 0
	);

	onMount(async () => {
		d3Module = await import('d3');
	});

	function generatePreferences() {
		const prefs = [];
		for (let i = 0; i < 40; i++) {
			prefs.push({
				chosenScore: 1.0 + Math.random() * 0.5,
				rejectedScore: -0.5 + Math.random() * 0.5
			});
		}
		return prefs;
	}

	async function startTraining() {
		if (!d3Module) return;
		isTraining = true;
		trainingComplete = false;
		displayedHistory = [];
		currentEpoch = 0;

		const preferences = generatePreferences();
		history = simulateRewardTraining(preferences, epochs);

		for (let i = 0; i < history.length; i++) {
			displayedHistory = history.slice(0, i + 1);
			currentEpoch = i;
			drawCharts();
			await sleep(60);
		}

		trainingComplete = true;
		isTraining = false;
	}

	function sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	function drawCharts() {
		if (!d3Module || !chartContainer || !accChartContainer) return;
		const d3 = d3Module;

		drawLineChart(d3, chartContainer, displayedHistory, 'loss', '#e94560', 'Loss', epochs);
		drawLineChart(
			d3,
			accChartContainer,
			displayedHistory,
			'accuracy',
			'#4ade80',
			'Accuracy',
			epochs,
			true
		);
	}

	function drawLineChart(d3, container, data, key, color, label, maxEpochs, isPercent = false) {
		d3.select(container).selectAll('*').remove();

		const margin = { top: 20, right: 30, bottom: 40, left: 50 };
		const width = container.clientWidth - margin.left - margin.right;
		const height = 220 - margin.top - margin.bottom;

		const svg = d3
			.select(container)
			.append('svg')
			.attr('width', width + margin.left + margin.right)
			.attr('height', height + margin.top + margin.bottom)
			.append('g')
			.attr('transform', `translate(${margin.left},${margin.top})`);

		const x = d3.scaleLinear().domain([0, maxEpochs]).range([0, width]);

		const yMax = isPercent ? 1 : d3.max(data, (d) => d[key]) * 1.1 || 1;
		const y = d3.scaleLinear().domain([0, yMax]).range([height, 0]);

		// Grid lines
		svg
			.append('g')
			.attr('class', 'grid')
			.call(d3.axisLeft(y).ticks(5).tickSize(-width).tickFormat(''))
			.selectAll('line')
			.attr('stroke', '#2a2a4a')
			.attr('stroke-dasharray', '2,2');
		svg.selectAll('.grid .domain').remove();

		// Axes
		svg
			.append('g')
			.attr('transform', `translate(0,${height})`)
			.call(d3.axisBottom(x).ticks(6))
			.selectAll('text')
			.attr('fill', '#8892a4')
			.attr('font-size', '11px');
		svg.selectAll('.domain').attr('stroke', '#2a2a4a');
		svg.selectAll('.tick line').attr('stroke', '#2a2a4a');

		svg
			.append('g')
			.call(
				d3
					.axisLeft(y)
					.ticks(5)
					.tickFormat((d) => (isPercent ? `${(d * 100).toFixed(0)}%` : d.toFixed(2)))
			)
			.selectAll('text')
			.attr('fill', '#8892a4')
			.attr('font-size', '11px');

		// Axis labels
		svg
			.append('text')
			.attr('x', width / 2)
			.attr('y', height + 35)
			.attr('text-anchor', 'middle')
			.attr('fill', '#8892a4')
			.attr('font-size', '12px')
			.text('Epoch');

		svg
			.append('text')
			.attr('transform', 'rotate(-90)')
			.attr('x', -height / 2)
			.attr('y', -40)
			.attr('text-anchor', 'middle')
			.attr('fill', '#8892a4')
			.attr('font-size', '12px')
			.text(label);

		// Area fill
		const area = d3
			.area()
			.x((d) => x(d.epoch))
			.y0(height)
			.y1((d) => y(d[key]))
			.curve(d3.curveMonotoneX);

		svg
			.append('path')
			.datum(data)
			.attr('fill', color)
			.attr('fill-opacity', 0.1)
			.attr('d', area);

		// Line
		const line = d3
			.line()
			.x((d) => x(d.epoch))
			.y((d) => y(d[key]))
			.curve(d3.curveMonotoneX);

		svg
			.append('path')
			.datum(data)
			.attr('fill', 'none')
			.attr('stroke', color)
			.attr('stroke-width', 2.5)
			.attr('d', line);

		// Current point
		if (data.length > 0) {
			const last = data[data.length - 1];
			svg
				.append('circle')
				.attr('cx', x(last.epoch))
				.attr('cy', y(last[key]))
				.attr('r', 4)
				.attr('fill', color)
				.attr('stroke', '#1a1a2e')
				.attr('stroke-width', 2);
		}
	}
</script>

<div class="reward-training">
	<!-- Formula -->
	<div class="formula-card">
		<h4>Bradley-Terry Preference Model</h4>
		<div class="formula">
			<code>L = -log( sigma( r_chosen - r_rejected ) )</code>
		</div>
		<p class="formula-desc">
			The reward model learns to assign higher scalar rewards to human-preferred responses.
			Training minimizes the negative log-likelihood of the observed preference ordering.
		</p>
	</div>

	<!-- Controls -->
	<div class="controls">
		<div class="control-group">
			<label for="epochs-input">Epochs</label>
			<input
				id="epochs-input"
				type="range"
				min="20"
				max="100"
				bind:value={epochs}
				disabled={isTraining}
			/>
			<span class="control-value">{epochs}</span>
		</div>
		<button class="btn btn-train" onclick={startTraining} disabled={isTraining}>
			{#if isTraining}
				Training... (Epoch {currentEpoch}/{epochs})
			{:else}
				Train Reward Model
			{/if}
		</button>
	</div>

	<!-- Stat Cards -->
	<div class="stats-row">
		<div class="stat-card">
			<span class="stat-value loss">{finalLoss.toFixed(4)}</span>
			<span class="stat-label">Final Loss</span>
		</div>
		<div class="stat-card">
			<span class="stat-value acc">{(finalAccuracy * 100).toFixed(1)}%</span>
			<span class="stat-label">Final Accuracy</span>
		</div>
		<div class="stat-card">
			<span class="stat-value epoch">{currentEpoch}</span>
			<span class="stat-label">Epoch</span>
		</div>
		<div class="stat-card">
			<span class="stat-value samples">40</span>
			<span class="stat-label">Preference Pairs</span>
		</div>
	</div>

	<!-- Charts -->
	<div class="charts-grid">
		<div class="chart-card">
			<h4>Training Loss</h4>
			<div class="chart" bind:this={chartContainer}></div>
		</div>
		<div class="chart-card">
			<h4>Classification Accuracy</h4>
			<div class="chart" bind:this={accChartContainer}></div>
		</div>
	</div>

	{#if trainingComplete}
		<div class="complete-banner">
			Reward model trained successfully. Proceed to PPO Optimization to use it.
		</div>
	{/if}
</div>

<style>
	.reward-training {
		max-width: 960px;
		margin: 0 auto;
	}

	.formula-card {
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 12px;
		padding: 1.5rem;
		margin-bottom: 1.5rem;
		text-align: center;
	}

	.formula-card h4 {
		color: #00d2ff;
		margin: 0 0 1rem;
		font-size: 1rem;
	}

	.formula {
		background: #0f0f23;
		border: 1px solid #2a2a4a;
		border-radius: 8px;
		padding: 1rem;
		margin-bottom: 1rem;
	}

	.formula code {
		color: #ffd700;
		font-family: 'Fira Code', monospace;
		font-size: 1.1rem;
	}

	.formula-desc {
		color: #8892a4;
		font-size: 0.85rem;
		line-height: 1.5;
		margin: 0;
	}

	.controls {
		display: flex;
		align-items: center;
		gap: 1.5rem;
		margin-bottom: 1.5rem;
		flex-wrap: wrap;
	}

	.control-group {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.control-group label {
		color: #8892a4;
		font-size: 0.85rem;
	}

	.control-group input[type='range'] {
		width: 120px;
		accent-color: #00d2ff;
	}

	.control-value {
		color: #00d2ff;
		font-family: 'Fira Code', monospace;
		font-weight: 600;
		min-width: 30px;
	}

	.btn-train {
		padding: 0.75rem 2rem;
		border-radius: 8px;
		font-weight: 600;
		font-size: 0.95rem;
		cursor: pointer;
		border: none;
		background: linear-gradient(135deg, #e94560, #a78bfa);
		color: white;
		transition: all 0.2s ease;
		font-family: inherit;
	}

	.btn-train:hover:not(:disabled) {
		transform: translateY(-1px);
		box-shadow: 0 4px 15px rgba(233, 69, 96, 0.3);
	}

	.btn-train:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.stats-row {
		display: flex;
		gap: 0.75rem;
		margin-bottom: 1.5rem;
		flex-wrap: wrap;
	}

	.stat-card {
		flex: 1;
		min-width: 120px;
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 8px;
		padding: 0.75rem;
		text-align: center;
	}

	.stat-value {
		display: block;
		font-size: 1.4rem;
		font-weight: 700;
		font-family: 'Fira Code', monospace;
	}

	.stat-value.loss {
		color: #e94560;
	}
	.stat-value.acc {
		color: #4ade80;
	}
	.stat-value.epoch {
		color: #00d2ff;
	}
	.stat-value.samples {
		color: #ffd700;
	}

	.stat-label {
		display: block;
		font-size: 0.75rem;
		color: #8892a4;
		margin-top: 0.25rem;
	}

	.charts-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
		margin-bottom: 1.5rem;
	}

	.chart-card {
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 12px;
		padding: 1rem;
	}

	.chart-card h4 {
		color: #e0e0e0;
		margin: 0 0 0.5rem;
		font-size: 0.9rem;
	}

	.chart {
		width: 100%;
		min-height: 220px;
	}

	.complete-banner {
		background: #4ade8015;
		border: 1px solid #4ade8040;
		color: #4ade80;
		border-radius: 8px;
		padding: 1rem;
		text-align: center;
		font-weight: 600;
	}

	@media (max-width: 700px) {
		.charts-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
