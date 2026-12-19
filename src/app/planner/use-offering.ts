import { useEffect, useState } from "react";
import { type Offering, readOffering } from "../../adapters/unb/offering";

export type OfferingState =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly offering: Offering;
      readonly sample: boolean;
    };

/** Reads the file `scripts/fetch-data.mts` placed in the site. */
export function useOffering(): OfferingState {
  const [state, setState] = useState<OfferingState>({ status: "loading" });
  useEffect(() => {
    let active = true;
    fetch("/data/offering.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(({ sample, offering }) => {
        const read = readOffering(offering);
        if (active) setState({ status: "ready", offering: read, sample });
      })
      .catch(() => active && setState({ status: "failed" }));
    return () => {
      active = false;
    };
  }, []);
  return state;
}
