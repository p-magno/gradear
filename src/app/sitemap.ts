import type { MetadataRoute } from "next";
import { SITE_URL } from "./site";

const ROUTES: ReadonlyArray<{
  path: string;
  changeFrequency: NonNullable<
    MetadataRoute.Sitemap[number]["changeFrequency"]
  >;
  priority: number;
  questionnaireOnly?: boolean;
}> = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  {
    path: "/avaliar",
    changeFrequency: "monthly",
    priority: 0.7,
    questionnaireOnly: true,
  },
  { path: "/opinioes", changeFrequency: "monthly", priority: 0.6 },
  { path: "/privacidade", changeFrequency: "monthly", priority: 0.5 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const questionnaireOn = process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE === "1";
  return ROUTES.filter(
    ({ questionnaireOnly }) => !questionnaireOnly || questionnaireOn,
  ).map(({ path, changeFrequency, priority }) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency,
    priority,
  }));
}
