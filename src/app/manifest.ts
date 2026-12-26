import type { MetadataRoute } from "next";

const icon = { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" };

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Masanta",
    short_name: "Masanta",
    description: "Budget tracking by Nepali or English month, and next-month prediction",
    lang: "en",
    categories: ["finance", "productivity"],
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Same as --background, so the start screen blends into the app.
    background_color: "#ecf5ef",
    theme_color: "#ecf5ef",
    icons: [
      icon,
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long press on the icon.
    shortcuts: [
      { name: "Add an entry", short_name: "Add", url: "/?add=1", icons: [icon] },
      { name: "Budget", url: "/workbook", icons: [icon] },
      { name: "Transactions", url: "/transactions", icons: [icon] },
    ],
  };
}
