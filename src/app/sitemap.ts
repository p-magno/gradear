import type { MetadataRoute } from "next";
import { SITE_URL } from "./site";

const ROUTES = [
  { path: "", changeFrequency: "weekly" as const, priority: 1 },
  { path: "/avaliar", changeFrequency: "monthly" as const, priority: 0.7 },
  { path: "/opinioes", changeFrequency: "monthly" as const, priority: 0.6 },
  { path: "/privacidade", changeFrequency: "monthly" as const, priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return ROUTES.map(({ path, changeFrequency, priority }) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency,
    priority,
  }));
}
