# RLHF Arena

Interactive visualization of the Reinforcement Learning from Human Feedback (RLHF) pipeline — from human preference collection through reward model training to PPO policy optimization. Built with SvelteKit and D3.js.

## Features

### Preference Collection
- Side-by-side response comparison UI for collecting human preferences
- 12+ response pairs across categories: helpfulness, safety, character consistency, creativity
- Running tally with category breakdown and Elo rating system
- Simulates the human feedback step that powers alignment

### Reward Model Training
- Animated loss curve showing Bradley-Terry preference loss convergence
- Live accuracy tracking on held-out preference pairs
- Implements: `L = -log(sigmoid(r_chosen - r_rejected))`
- Visual explanation of how scalar rewards are learned from pairwise comparisons

### PPO Optimization
- Simulated policy optimization loop with animated dual-axis charts
- Reward score vs. KL divergence tradeoff visualization
- Adjustable KL coefficient (beta) to control alignment-capability tradeoff
- Clipped surrogate objective tracking

## Tech Stack

- **SvelteKit** (Svelte 5 with runes)
- **D3.js** for animated training curves and charts
- **Pure JS** RLHF math engine (Bradley-Terry, PPO clipped objective, KL divergence, Elo ratings)
- Pre-generated response pairs as JSON fixtures
- Zero API calls — all computations run locally in the browser

## Quick Start

```bash
npm install
npm run dev
```

## Architecture

```
src/
  lib/
    engine/rlhf.js          — RLHF math (Bradley-Terry, PPO, KL divergence, Elo)
    data/responses.js        — Pre-generated response pairs for preference collection
    components/
      PreferenceCollector.svelte  — Side-by-side preference labeling UI
      RewardTraining.svelte       — Animated reward model training visualization
      PPODashboard.svelte         — PPO optimization with KL penalty tracking
  routes/
    +page.svelte             — Main app with tabbed interface
```

## Why This Matters

RLHF is the core technique behind aligning conversational AI models. Every major chatbot — from ChatGPT to Character.AI — uses some form of human preference learning to make models helpful, harmless, and honest. This project demonstrates understanding of:

- **Bradley-Terry preference modeling** — the mathematical foundation of reward learning
- **PPO with KL constraints** — how to optimize without reward hacking
- **The alignment tax** — the tradeoff between capability and safety
- **Data quality in RLHF** — how noisy preferences degrade reward model accuracy
