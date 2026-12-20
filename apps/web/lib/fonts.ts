import { El_Messiri, IBM_Plex_Sans_Arabic } from "next/font/google";

export const arabicDisplay = El_Messiri({
  subsets: ["arabic", "latin"],
  variable: "--font-arabic-display",
  display: "swap",
});

export const arabicSans = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic-sans",
  display: "swap",
});
