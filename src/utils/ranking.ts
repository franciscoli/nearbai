import type { Restaurant } from '../types/restaurant';

/**
 * Bayesian weighted rating (IMDb-style):
 *   score = (v / (v + m)) * R + (m / (v + m)) * C
 * Penalizes places with very few reviews so a 5.0★ (3 reviews)
 * ranks below a 4.7★ (2,000 reviews).
 */
export function computeWeightedRating(
  rating = 0,
  reviewCount = 0,
  priorMean = 4.0,
  minWeightReviews = 50
): number {
  if (rating <= 0 || reviewCount <= 0) return 0;
  const bayesian =
    (reviewCount / (reviewCount + minWeightReviews)) * rating +
    (minWeightReviews / (reviewCount + minWeightReviews)) * priorMean;
  const popularityBonus = Math.log10(reviewCount + 1) * 0.08;
  return bayesian + popularityBonus;
}

function getMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function rankTopPlaces<T extends Pick<Restaurant, 'rating' | 'userRatingCount'>>(
  places: T[],
  options: { minReviews?: number; limit?: number } = {}
): T[] {
  const { minReviews = 20, limit = 10 } = options;

  const rated = places.filter((p) => typeof p.rating === 'number');
  const counts = rated.map((p) => p.userRatingCount ?? 0).filter((c) => c > 0);
  const medianCount = getMedian(counts);

  // Adapt review threshold & weight to local density (big city vs. remote village)
  const adaptiveMinReviews =
    medianCount >= 300 ? Math.max(minReviews, 80) : medianCount >= 50 ? minReviews : 3;
  const adaptiveWeightM = Math.max(30, Math.min(800, Math.round(medianCount * 0.5)));

  const eligible = rated.filter((p) => (p.userRatingCount ?? 0) >= adaptiveMinReviews);
  const pool = eligible.length > 0 ? eligible : rated;

  return [...pool]
    .sort((a, b) => {
      const scoreA = computeWeightedRating(a.rating, a.userRatingCount, 4.0, adaptiveWeightM);
      const scoreB = computeWeightedRating(b.rating, b.userRatingCount, 4.0, adaptiveWeightM);
      return scoreB - scoreA;
    })
    .slice(0, limit);
}
