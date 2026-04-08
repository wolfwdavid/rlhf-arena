/**
 * RLHF Math Engine
 *
 * Implements the core mathematical building blocks of the RLHF pipeline:
 *   - Bradley-Terry preference model
 *   - PPO clipped surrogate objective
 *   - KL divergence
 *   - Elo rating system
 *   - Simulated reward-model training
 *   - Simulated PPO optimization
 */

/**
 * Standard sigmoid / logistic function.
 * @param {number} x
 * @returns {number} 1 / (1 + exp(-x)), clamped for numerical safety
 */
export function sigmoid(x) {
	if (x > 500) return 1;
	if (x < -500) return 0;
	return 1 / (1 + Math.exp(-x));
}

/**
 * Bradley-Terry loss for a single preference pair.
 *
 *   L = -log( sigmoid( r_chosen - r_rejected ) )
 *
 * @param {number} rewardChosen  - scalar reward for the preferred response
 * @param {number} rewardRejected - scalar reward for the rejected response
 * @returns {number} non-negative loss value
 */
export function bradleyTerryLoss(rewardChosen, rewardRejected) {
	const diff = rewardChosen - rewardRejected;
	const p = sigmoid(diff);
	// Clamp to avoid -log(0)
	return -Math.log(Math.max(p, 1e-10));
}

/**
 * PPO clipped surrogate objective for a single timestep.
 *
 *   L^CLIP = min( ratio * A, clip(ratio, 1-eps, 1+eps) * A )
 *
 * @param {number} ratio     - pi_theta(a|s) / pi_old(a|s)
 * @param {number} advantage - estimated advantage A_t
 * @param {number} epsilon   - clipping parameter (default 0.2)
 * @returns {number} clipped objective (to be maximized)
 */
export function ppoClippedObjective(ratio, advantage, epsilon = 0.2) {
	const clipped = Math.min(Math.max(ratio, 1 - epsilon), 1 + epsilon);
	return Math.min(ratio * advantage, clipped * advantage);
}

/**
 * KL divergence  KL(P || Q) = sum_i P(i) * log( P(i) / Q(i) ).
 *
 * Both arrays must be valid probability distributions (non-negative, sum to 1).
 * A small epsilon is added to avoid log(0).
 *
 * @param {number[]} pProbs - distribution P
 * @param {number[]} qProbs - distribution Q
 * @returns {number} KL divergence (non-negative)
 */
export function klDivergence(pProbs, qProbs) {
	const eps = 1e-10;
	let kl = 0;
	for (let i = 0; i < pProbs.length; i++) {
		const p = Math.max(pProbs[i], eps);
		const q = Math.max(qProbs[i], eps);
		kl += p * Math.log(p / q);
	}
	return Math.max(kl, 0); // guard floating-point noise
}

/**
 * Simulate reward model training over multiple epochs.
 *
 * We assign each preference a random "true" reward delta and train a
 * simple scalar model (one weight) via gradient descent on the
 * Bradley-Terry loss.
 *
 * @param {Array<{chosenScore: number, rejectedScore: number}>} preferences
 * @param {number} epochs
 * @returns {{epoch: number, loss: number, accuracy: number}[]}
 */
export function simulateRewardTraining(preferences, epochs = 50) {
	const history = [];
	// Initialize model parameter (scalar bias that shifts reward difference)
	let w = 0.01;
	const lr = 0.15;

	for (let epoch = 0; epoch <= epochs; epoch++) {
		let totalLoss = 0;
		let correct = 0;

		for (const pref of preferences) {
			const rChosen = pref.chosenScore * w;
			const rRejected = pref.rejectedScore * w;
			const loss = bradleyTerryLoss(rChosen, rRejected);
			totalLoss += loss;

			const diff = rChosen - rRejected;
			if (diff > 0) correct++;

			// gradient of BT loss w.r.t. w
			const sig = sigmoid(diff);
			const grad = -(1 - sig) * (pref.chosenScore - pref.rejectedScore);
			w -= lr * grad / preferences.length;
		}

		history.push({
			epoch,
			loss: totalLoss / preferences.length,
			accuracy: correct / preferences.length
		});
	}
	return history;
}

/**
 * Simulate PPO optimization of a policy against a reward model.
 *
 * Produces a realistic-looking optimization trace showing reward
 * increasing while KL divergence grows, with occasional clipping.
 *
 * @param {object}  _rewardModel - (unused placeholder for API compat)
 * @param {number}  episodes     - number of optimization steps
 * @param {number}  beta         - KL penalty coefficient
 * @returns {{step: number, reward: number, kl: number, clippedFraction: number}[]}
 */
export function simulatePPO(_rewardModel = null, episodes = 100, beta = 0.1) {
	const trace = [];
	let reward = 0.05;
	let kl = 0.001;

	for (let step = 0; step <= episodes; step++) {
		// Reward increases with diminishing returns, influenced by KL penalty
		const rewardGain = (0.3 / (1 + step * 0.03)) * (1 + 0.2 * (Math.random() - 0.5));
		const klGrowth = 0.005 + 0.002 * Math.random() + 0.0001 * step;
		const klPenalty = beta * kl;

		reward += rewardGain - klPenalty * 0.1;
		kl += klGrowth;

		// Clipped fraction increases as policy diverges
		const baseFraction = Math.min(0.4, 0.02 + step * 0.003);
		const clippedFraction = baseFraction + 0.05 * (Math.random() - 0.3);

		trace.push({
			step,
			reward: Math.max(0, reward),
			kl: Math.max(0, kl),
			clippedFraction: Math.max(0, Math.min(1, clippedFraction))
		});
	}
	return trace;
}

/**
 * Update Elo ratings after a single comparison.
 *
 * @param {number} ratingA - current rating of model A
 * @param {number} ratingB - current rating of model B
 * @param {'A'|'B'|'draw'} winner - which model won
 * @param {number} k - rating sensitivity (default 32)
 * @returns {{newRatingA: number, newRatingB: number}}
 */
export function eloRating(ratingA, ratingB, winner, k = 32) {
	const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
	const expectedB = 1 - expectedA;

	let scoreA, scoreB;
	if (winner === 'A') {
		scoreA = 1;
		scoreB = 0;
	} else if (winner === 'B') {
		scoreA = 0;
		scoreB = 1;
	} else {
		scoreA = 0.5;
		scoreB = 0.5;
	}

	return {
		newRatingA: ratingA + k * (scoreA - expectedA),
		newRatingB: ratingB + k * (scoreB - expectedB)
	};
}
