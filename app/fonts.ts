import localFont from "next/font/local";

// The fonts live in app/fonts (Latin set, the same files Google Fonts serves), so the site never
// depends on reaching Google: if it can't, pages fall back to Arial. Both are under the SIL Open Font
// License; see app/fonts/*-OFL.txt.
export const geistSans = localFont({
  src: "./fonts/Geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

// Heavy condensed face for big slogans (hero, 404): the sports-poster look.
export const anton = localFont({
  src: "./fonts/Anton-latin.woff2",
  variable: "--font-anton",
  weight: "400",
  display: "swap",
});
