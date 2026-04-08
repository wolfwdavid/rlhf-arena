<script>
	import { onMount } from 'svelte';
	import { simulatePPO } from '$lib/engine/rlhf.js';

	let chartContainer = $state(null);
	let isRunning = $state(false);
	let runComplete = $state(false);
	let beta = $state(0.1);
	let episodes = $state(100);
	let trace = $state([]);
	let displayedTrace = $state([]);
	let currentStep = $state(0);
	let d3Module = $state(null);

	let currentReward = $derived(
		displayedTrace.length > 0 ? displayedTrace[displayedTrace.length - 1].reward : 0
	);
	let currentKL = $derived(
		displayedTrace.length > 0 ? displayedTrace[displayedTrace.length - 1].kl : 0
	);
	let currentClipped = $derived(
		displayedTrace.length > 0 ? displayedTrace[displayedTrace.length - 1].clippedFraction : 0
	);

	onMount(async () => {
		d3Module = await import('d3');
	});

	async function startPPO() {
		if (!d3Module) return;
		isRunning = true;
		runComplete = false;
		displayedTrace = [];
		currentStep = 0;

		trace = simulatePPO(null, episodes, beta);

		for (let i = 0; i < trace.length; i++) {
			displayedTrace = trace.slice(0, i + 1);
			currentStep = i;
			drawChart();
			await sleep(40);
		}

		runComplete = true;
		isRunning = false;
	}

	function sleep(ms) {
		return new Promise((resolve) => setTimeout(resolve, ms));
	}

	function drawChart() {
		if (!d3Module || !chartContainer) return;
		const d3 = d3Module;
		const data = displayedTrace;

		d3.select(chartContainer).selectAll('*').remove();

		const margin = { top: 20, right: 60, bottom: 40, left: 60 };
		const width = chartContainer.clientWidth - margin.left - margin.right;
		const height = 300 - margin.top - margin.bottom;

		const svg = d3
			.select(chartContainer)
			.append('svg')
			.attr('width', width + margin.left + margin.right)
			.attr('height', height + margin.top + margin.bottom)
			.append('g')
			.attr('transform', `translate(${margin.left},${margin.top})`);

		const x = d3.scaleLinear().domain([0, episodes]).range([0, width]);

		const maxReward = d3.max(trace, (d) => d.reward) * 1.1 || 3;
		const yLeft = d3.scaleLinear().domain([0, maxReward]).range([height, 0]);

		const maxKL = d3.max(trace, (d) => d.kl) * 1.1 || 1;
		const yRight = d3.scaleLinear().domain([0, maxKL]).range([height, 0]);

		// Grid
		svg
			.append('g')
			.call(d3.axisLeft(yLeft).ticks(5).tickSize(-width).tickFormat(''))
			.selectAll('line')
			.attr('stroke', '#2a2a4a')
			.attr('stroke-dasharray', '2,2');
		svg.selectAll('.domain').remove();

		// X axis
		svg
			.append('g')
			.attr('transform', `translate(0,${height})`)
			.call(d3.axisBottom(x).ticks(8))
			.selectAll('text')
			.attr('fill', '#8892a4')
			.attr('font-size', '11px');

		// Left Y axis (Reward)
		const leftAxis = svg.append('g').call(d3.axisLeft(yLeft).ticks(5));
		leftAxis.selectAll('text').attr('fill', '#4ade80').attr('font-size', '11px');
		leftAxis.selectAll('.tick line').attr('stroke', '#2a2a4a');

		svg
			.append('text')
			.attr('transform', 'rotate(-90)')
			.attr('x', -height / 2)
			.attr('y', -45)
			.attr('text-anchor', 'middle')
			.attr('fill', '#4ade80')
			.attr('font-size', '12px')
			.text('Reward');

		// Right Y axis (KL)
		const rightAxis = svg
			.append('g')
			.attr('transform', `translate(${width},0)`)
			.call(d3.axisRight(yRight).ticks(5));
		rightAxis.selectAll('text').attr('fill', '#e94560').attr('font-size', '11px');
		rightAxis.selectAll('.tick line').attr('stroke', '#2a2a4a');

		svg
			.append('text')
			.attr('transform', 'rotate(90)')
			.attr('x', height / 2)
			.attr('y', -width - 45)
			.attr('text-anchor', 'middle')
			.attr('fill', '#e94560')
			.attr('font-size', '12px')
			.text('KL Divergence');

		svg
			.append('text')
			.attr('x', width / 2)
			.attr('y', height + 35)
			.attr('text-anchor', 'middle')
			.attr('fill', '#8892a4')
			.attr('font-size', '12px')
			.text('PPO Step');

		// Reward area + line
		const rewardArea = d3
			.area()
			.x((d) => x(d.step))
			.y0(height)
			.y1((d) => yLeft(d.reward))
			.curve(d3.curveMonotoneX);

		svg
			.append('path')
			.datum(data)
			.attr('fill', '#4ade80')
			.attr('fill-opacity', 0.08)
			.attr('d', rewardArea);

		const rewardLine = d3
			.line()
			.x((d) => x(d.step))
			.y((d) => yLeft(d.reward))
			.curve(d3.curveMonotoneX);

		svg
			.append('path')
			.datum(data)
			.attr('fill', 'none')
			.attr('stroke', '#4ade80')
			.attr('stroke-width', 2.5)
			.attr('d', rewardLine);

		// KL area + line
		const klArea = d3
			.area()
			.x((d) => x(d.step))
			.y0(height)
			.y1((d) => yRight(d.kl))
			.curve(d3.curveMonotoneX);

		svg
			.append('path')
			.datum(data)
			.attr('fill', '#e94560')
			.attr('fill-opacity', 0.08)
			.attr('d', klArea);

		const klLine = d3
			.line()
			.x((d) => x(d.step))
			.y((d) => yRight(d.kl))
			.curve(d3.curveMonotoneX);

		svg
			.append('path')
			.datum(data)
			.attr('fill', 'none')
			.attr('stroke', '#e94560')
			.attr('stroke-width', 2.5)
			.attr('stroke-dasharray', '6,3')
			.attr('d', klLine);

		// Legend
		const legend = svg.append('g').attr('transform', `translate(${width - 150}, 5)`);

		legend.append('line').attr('x1', 0).attr('x2', 20).attr('y1', 0).attr('y2', 0)
			.attr('stroke', '#4ade80').attr('stroke-width', 2.5);
		legend.append('text').attr('x', 25).attr('y', 4)
			.attr('fill', '#4ade80').attr('font-size', '11px').text('Reward');

		legend.append('line').attr('x1', 0).attr('x2', 20).attr('y1', 18).attr('y2', 18)
			.attr('stroke', '#e94560').attr('stroke-width', 2.5).attr('stroke-dasharray', '6,3');
		legend.append('text').attr('x', 25).attr('y', 22)
			.attr('fill', '#e94560').attr('font-size', '11px').text('KL Divergence');
	}
</script>

<div class="ppo-dashboard">
	<!-- Explanation -->
	<div class="info-card">
		<h4>Proximal Policy Optimization (PPO)</h4>
		<p>
			PPO fine-tunes the language model to maximize the reward model's score while staying close
			to the original SFT policy. The KL penalty (controlled by beta) prevents
			<strong>reward hacking</strong> — where the model finds degenerate outputs that score high
			on the reward model but are actually low quality.
		</p>
		<div class="formula">
			<code>objective = E[ min(ratio * A, clip(ratio, 1-eps, 1+eps) * A) - beta * KL(pi || pi_ref) ]</code>
		</div>
	</div>

	<!-- Controls -->
	<div class="controls">
		<div class="control-group">
			<label for="beta-slider">KL Coefficient (beta)</label>
			<input
				id="beta-slider"
				type="range"
				min="0.01"
				max="0.5"
				step="0.01"
				bind:value={beta}
				disabled={isRunning}
			/>
			<span class="control-value">{beta.toFixed(2)}</span>
		</div>
		<div class="control-group">
			<label for="episodes-slider">Steps</label>
			<input
				id="episodes-slider"
				type="range"
				min="50"
				max="200"
				step="10"
				bind:value={episodes}
				disabled={isRunning}
			/>
			<span class="control-value">{episodes}</span>
		</div>
		<button class="btn btn-ppo" onclick={startPPO} disabled={isRunning}>
			{#if isRunning}
				Running PPO... (Step {currentStep}/{episodes})
			{:else}
				Start PPO
			{/if}
		</button>
	</div>

	<!-- Stats -->
	<div class="stats-row">
		<div class="stat-card">
			<span class="stat-value reward">{currentReward.toFixed(3)}</span>
			<span class="stat-label">Current Reward</span>
		</div>
		<div class="stat-card">
			<span class="stat-value kl">{currentKL.toFixed(4)}</span>
			<span class="stat-label">KL Divergence</span>
		</div>
		<div class="stat-card">
			<span class="stat-value clipped">{(currentClipped * 100).toFixed(1)}%</span>
			<span class="stat-label">Clipped Fraction</span>
		</div>
		<div class="stat-card">
			<span class="stat-value betaval">{beta.toFixed(2)}</span>
			<span class="stat-label">Beta</span>
		</div>
	</div>

	<!-- Chart -->
	<div class="chart-card">
		<h4>PPO Optimization Trace</h4>
		<div class="chart" bind:this={chartContainer}></div>
	</div>

	{#if runComplete}
		<div class="complete-banner">
			PPO optimization complete. The policy has been fine-tuned against the reward model.
			{#if currentKL > 0.5}
				<br /><span class="warning">Warning: High KL divergence detected. Consider increasing beta to constrain policy drift.</span>
			{/if}
		</div>
	{/if}
</div>

<style>
	.ppo-dashboard {
		max-width: 960px;
		margin: 0 auto;
	}

	.info-card {
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 12px;
		padding: 1.5rem;
		margin-bottom: 1.5rem;
	}

	.info-card h4 {
		color: #a78bfa;
		margin: 0 0 0.75rem;
	}

	.info-card p {
		color: #8892a4;
		line-height: 1.6;
		margin: 0 0 1rem;
		font-size: 0.9rem;
	}

	.info-card strong {
		color: #e94560;
	}

	.formula {
		background: #0f0f23;
		border: 1px solid #2a2a4a;
		border-radius: 8px;
		padding: 0.75rem 1rem;
		text-align: center;
	}

	.formula code {
		color: #ffd700;
		font-family: 'Fira Code', monospace;
		font-size: 0.85rem;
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
		white-space: nowrap;
	}

	.control-group input[type='range'] {
		width: 120px;
		accent-color: #a78bfa;
	}

	.control-value {
		color: #a78bfa;
		font-family: 'Fira Code', monospace;
		font-weight: 600;
		min-width: 35px;
	}

	.btn-ppo {
		padding: 0.75rem 2rem;
		border-radius: 8px;
		font-weight: 600;
		font-size: 0.95rem;
		cursor: pointer;
		border: none;
		background: linear-gradient(135deg, #a78bfa, #00d2ff);
		color: white;
		transition: all 0.2s ease;
		font-family: inherit;
	}

	.btn-ppo:hover:not(:disabled) {
		transform: translateY(-1px);
		box-shadow: 0 4px 15px rgba(167, 139, 250, 0.3);
	}

	.btn-ppo:disabled {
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

	.stat-value.reward {
		color: #4ade80;
	}
	.stat-value.kl {
		color: #e94560;
	}
	.stat-value.clipped {
		color: #ffd700;
	}
	.stat-value.betaval {
		color: #a78bfa;
	}

	.stat-label {
		display: block;
		font-size: 0.75rem;
		color: #8892a4;
		margin-top: 0.25rem;
	}

	.chart-card {
		background: #16213e;
		border: 1px solid #2a2a4a;
		border-radius: 12px;
		padding: 1rem;
		margin-bottom: 1.5rem;
	}

	.chart-card h4 {
		color: #e0e0e0;
		margin: 0 0 0.5rem;
		font-size: 0.9rem;
	}

	.chart {
		width: 100%;
		min-height: 300px;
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

	.warning {
		color: #ffd700;
		font-weight: 400;
	}
</style>
