import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import Navbar from "./components/Navbar";
import AnnouncementBar from "./components/AnnouncementBar";
import Footer from "./components/Footer";
import SiteChrome from "./components/SiteChrome";
import NightMode from "./components/dev/NightMode";
import { getSearchProducts } from "@/lib/products";

// The fonts live in app/fonts (Latin set, the same files Google Fonts serves), so the site never
// depends on reaching Google: if it can't, pages fall back to Arial. Both are under the SIL Open Font
// License; see app/fonts/*-OFL.txt.
const geistSans = localFont({
  src: "./fonts/Geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
});

// Heavy condensed face for big slogans (hero, 404): the sports-poster look.
const anton = localFont({
  src: "./fonts/Anton-latin.woff2",
  variable: "--font-anton",
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  // Shared links need a full address for their image; set SITE_URL to the real one when the store goes live.
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Red Kicks — Find your next pair",
    template: "%s | Red Kicks",
  },
  description:
    "Explore sneakers, everyday favourites, and performance footwear from Nike, Adidas, ASICS, On, New Balance, and Birkenstock at Red Kicks.",
  openGraph: { siteName: "Red Kicks", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

// The phone's browser bar takes the colour of the black strip at the top of the page.
export const viewport: Viewport = { themeColor: "#181818" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The search bar runs in the browser, so the server loads its shoes and hands them over.
  const searchProducts = await getSearchProducts();

  return (
    <html lang="en" className={`${geistSans.variable} ${anton.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a href="#main-content" className="skip-link">Skip to content</a>
        {/* Announcement bar above the menu, where shoppers expect it (Nike, Adidas, JD). On the checkout the
            header and footer are swapped for slim ones (SiteChrome). */}
        <SiteChrome
          header={
            <>
              <AnnouncementBar />
              <Navbar searchProducts={searchProducts} />
            </>
          }
          footer={<Footer />}
        >
          {children}
        </SiteChrome>
        {/* Development only: a night view to rest the eyes. Never part of the real site. */}
        {process.env.NODE_ENV === "development" && <NightMode />}
      </body>
    </html>
  );
}
