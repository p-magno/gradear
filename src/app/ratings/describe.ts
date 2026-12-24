import type { Reviews } from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import { personName, plural } from "../../text/format";

/** The rating the score uses for a Professor, always with how many reviews are behind it. */
export function describeRating(rating: { value: number; reviews: number }) {
  return `nota ${Math.round(rating.value * 100)}% (${plural(rating.reviews, "avaliação", "avaliações")})`;
}

/** One line for a whole schedule in a list: who is rated, and how many are not. */
export function describeTeachers(
  picks: readonly Section[],
  { ratings }: Reviews,
): string {
  const professors = [...new Set(picks.flatMap((s) => s.professors))];
  if (professors.length === 0) return "Docentes a definir";
  const first = (name: string) => personName(name).split(" ")[0];
  const shortName = (name: string) =>
    professors.some((other) => other !== name && first(other) === first(name))
      ? `${first(name)} ${personName(name).split(" ").at(-1)}`
      : first(name);
  const rated = professors
    .flatMap((name) => {
      const rating = ratings.get(name);
      return rating ? [{ name, value: rating.value }] : [];
    })
    .sort((a, b) => b.value - a.value);
  if (rated.length === 0) return "Docentes ainda sem nota";
  const without = professors.length - rated.length;
  const told = rated.map(
    ({ name, value }) => `${shortName(name)} ${Math.round(value * 100)}%`,
  );
  return `Docentes: ${told.join(" · ")}${without > 0 ? ` · ${without} sem nota` : ""}`;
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
