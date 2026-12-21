import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Basic browser protections on every page.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Browsers must not guess a file's type (a picture can't be run as a script).
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Other sites can't show the store inside a frame (protects against click tricks).
          { key: "X-Frame-Options", value: "DENY" },
          // Links to other sites only tell them the store's address, never the full page URL.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // The store never uses the camera, microphone or location.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  images: {
    // Allowed `quality` values for next/image. 90 is the sharp-but-reasonable setting the
    // category and hero photos use; anything not listed here is rejected with a 400.
    qualities: [75, 90, 100],
  },
};

export default nextConfig;
