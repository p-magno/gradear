import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans, Jersey_10 } from "next/font/google";
import { OLD_ADDRESS_SCRIPT } from "./old-address";
import { HOME_TITLE, SITE_DESCRIPTION, SITE_URL, socialMetadata } from "./site";
import { SCENE_SCRIPT } from "./theme";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
});

/** The voice of the calendar: only its dialogue box uses it, so it is not loaded in advance. */
const pixel = Jersey_10({
  variable: "--font-pixel",
  weight: "400",
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "./" },
  ...socialMetadata({
    title: HOME_TITLE,
    description: SITE_DESCRIPTION,
    path: "/",
  }),
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#431029" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${ibmPlexSans.variable} ${pixel.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: OLD_ADDRESS_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SCENE_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
