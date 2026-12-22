import type { Reviews } from "../../adapters/unb/reviews";
import { plural } from "../../text/format";

/** The rating the score uses for a Professor, always with how many reviews are behind it. */
export function describeRating(rating: { value: number; reviews: number }) {
  return `nota ${Math.round(rating.value * 100)}% (${plural(rating.reviews, "avaliação", "avaliações")})`;
}

/** The short form beside a name: the rating, sentences without one, or nothing at all. */
export function shortOpinion(
  reviews: Reviews,
  course: string,
  professor: string,
): string {
  const rating = reviews.ratings.get(professor);
  if (rating) return describeRating(rating);
  const told =
    reviews.opinions(course, professor).length > 0 ||
    reviews.of(course, professor).length > 0;
  return told ? "sem nota, há relatos" : "sem avaliação";
}
