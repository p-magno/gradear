import { useEffect, useState } from "react";
import { type Offering, readOffering } from "../../adapters/unb/offering";
import { type Reviews, readReviews } from "../../adapters/unb/reviews";

export type TermState =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly offering: Offering;
      readonly reviews: Reviews;
      readonly sample: boolean;
    };

/** Reads the file `scripts/fetch-data.mts` placed in the site. */
export function useTerm(): TermState {
  const [state, setState] = useState<TermState>({ status: "loading" });
  useEffect(() => {
    let active = true;
    fetch("/data/term.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        const offering = readOffering(data.offering);
        const reviews = readReviews(data.reviews);
        if (!active) return;
        setState({ status: "ready", offering, reviews, sample: data.sample });
      })
      .catch(() => active && setState({ status: "failed" }));
    return () => {
      active = false;
    };
  }, []);
  return state;
}
