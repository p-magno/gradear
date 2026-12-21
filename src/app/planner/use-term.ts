import { useEffect, useState } from "react";
import { type Catalog, readCatalog } from "../../adapters/unb/catalog";
import { type Offering, readOffering } from "../../adapters/unb/offering";
import { type PassRates, readPassRates } from "../../adapters/unb/pass-rates";
import { type Reviews, readReviews } from "../../adapters/unb/reviews";

export type TermState =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly offering: Offering;
      readonly catalog: Catalog;
      readonly reviews: Reviews;
      readonly passRates: PassRates;
      readonly sample: boolean;
      /** False while professor ratings are kept off the site (ADR 0028). */
      readonly reviewsPublished: boolean;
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
        const reviews = readReviews(data.reviews, data.lines);
        if (!active) return;
        setState({
          status: "ready",
          offering,
          catalog: readCatalog(data),
          reviews,
          passRates: readPassRates(data.passRates),
          sample: data.sample,
          reviewsPublished: data.reviewsPublished !== false,
        });
      })
      .catch(() => active && setState({ status: "failed" }));
    return () => {
      active = false;
    };
  }, []);
  return state;
}
