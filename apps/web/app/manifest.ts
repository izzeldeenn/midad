import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "مِداد MIDĀD",
    short_name: "مِداد",
    description:
      "An independent, open-source digital community for art students, graduates and artists.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f1e7",
    theme_color: "#a33a1f",
    lang: "ar",
    dir: "rtl",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon-maskable.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
