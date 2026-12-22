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
  return (
    (reviewCount / (reviewCount + minWeightReviews)) * rating +
    (minWeightReviews / (reviewCount + minWeightReviews)) * priorMean
  );
}

export function rankTopPlaces<T extends Pick<Restaurant, 'rating' | 'userRatingCount'>>(
  places: T[],
  options: { minReviews?: number; limit?: number } = {}
): T[] {
  const { minReviews = 20, limit = 10 } = options;

  const eligible = places.filter(
    (p) => typeof p.rating === 'number' && (p.userRatingCount ?? 0) >= minReviews
  );

  // If strict threshold filters out everything, fall back to any rated places
  const pool = eligible.length > 0 ? eligible : places.filter((p) => typeof p.rating === 'number');

  return [...pool]
    .sort((a, b) => {
      const scoreA = computeWeightedRating(a.rating, a.userRatingCount);
      const scoreB = computeWeightedRating(b.rating, b.userRatingCount);
      return scoreB - scoreA;
    })
    .slice(0, limit);
}
