import type { Metadata } from "next";

export const SITE_NAME = "Gradear";
export const SITE_URL = "https://gradear.com.br";
export const HOME_TITLE = "Gradear · A grade da UnB do jeito que você precisa";
export const SITE_DESCRIPTION =
  "Personalize sua grade na UnB com filtros para escolher os melhores professores pelas avaliações, evitar lacunas entre aulas e priorizar o que importa para você.";
export const OG_IMAGE_PATH = "/og-gradear.png";
export const OG_IMAGE_ALT =
  "Gradear — personalize sua grade horária da UnB com avaliações de docentes e horários sem lacunas";

export function pageTitle(page?: string): string {
  const name = page?.trim() ?? "";
  return name === "" ? SITE_NAME : `${name} · ${SITE_NAME}`;
}

export function socialMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Pick<Metadata, "title" | "description" | "openGraph" | "twitter"> {
  return {
    title,
    description,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      images: [
        {
          url: OG_IMAGE_PATH,
          width: 1200,
          height: 630,
          alt: OG_IMAGE_ALT,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}
