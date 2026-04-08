<script>
	import PreferenceCollector from '$lib/components/PreferenceCollector.svelte';
	import RewardTraining from '$lib/components/RewardTraining.svelte';
	import PPODashboard from '$lib/components/PPODashboard.svelte';

	let activeTab = $state('preferences');
</script>

<svelte:head>
	<title>RLHF Arena — Interactive Alignment Pipeline</title>
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Fira+Code:wght@400;500;700&display=swap" rel="stylesheet" />
</svelte:head>

<div class="app">
	<header>
		<h1>RLHF Arena</h1>
		<p class="subtitle">Interactive Reinforcement Learning from Human Feedback Pipeline</p>
	</header>

	<nav class="tabs">
		<button class:active={activeTab === 'preferences'} onclick={() => (activeTab = 'preferences')}>
			Preference Collection
		</button>
		<button class:active={activeTab === 'reward'} onclick={() => (activeTab = 'reward')}>
			Reward Model
		</button>
		<button class:active={activeTab === 'ppo'} onclick={() => (activeTab = 'ppo')}>
			PPO Optimization
		</button>
	</nav>

	<main>
		{#if activeTab === 'preferences'}
			<PreferenceCollector />
		{:else if activeTab === 'reward'}
			<RewardTraining />
		{:else if activeTab === 'ppo'}
			<PPODashboard />
		{/if}
	</main>

	<footer>
		<p>Built with SvelteKit + D3.js | All computations run locally in the browser | No API calls</p>
	</footer>
</div>

<style>
	:global(body) {
		margin: 0;
		background: #1a1a2e;
		color: #e0e0e0;
		font-family: 'Inter', 'Segoe UI', sans-serif;
	}
	.app { max-width: 1200px; margin: 0 auto; padding: 0 20px; }

	header {
		padding: 24px 0 16px;
		border-bottom: 2px solid #e94560;
		margin-bottom: 20px;
	}
	header h1 {
		margin: 0; font-size: 28px; font-weight: 700;
		background: linear-gradient(135deg, #e94560, #ffd700);
		-webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
	}
	.subtitle { margin: 4px 0 0; color: #8892a4; font-size: 14px; }

	nav.tabs { display: flex; gap: 0; border-bottom: 2px solid #2a2a4a; margin-bottom: 20px; }
	nav.tabs button {
		padding: 12px 24px; border: none; border-bottom: 3px solid transparent;
		background: transparent; color: #8892a4; font-size: 14px; font-weight: 500;
		cursor: pointer; transition: all 0.2s;
	}
	nav.tabs button:hover { color: #e0e0e0; }
	nav.tabs button.active { color: #00d2ff; border-bottom-color: #00d2ff; }

	main { min-height: 60vh; }

	footer { margin-top: 40px; padding: 20px 0; border-top: 1px solid #2a2a4a; text-align: center; }
	footer p { color: #8892a4; font-size: 12px; }
</style>
