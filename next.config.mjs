import withPWAInit from "next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  buildExcludes: [/middleware-manifest\.json$/],
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\/.*/i,
      handler: "CacheFirst",
      options: {
        cacheName: "eaglebox-images",
        expiration: { maxEntries: 64, maxAgeSeconds: 60 * 60 * 24 * 30 },
        cacheableResponse: { statuses: [0, 200] },
      },
    },
    {
      urlPattern: /\.(?:js|css|woff2?|png|svg|ico)$/i,
      handler: "StaleWhileRevalidate",
      options: { cacheName: "eaglebox-static", expiration: { maxEntries: 128, maxAgeSeconds: 60 * 60 * 24 * 7 } },
    },
  ],
});

/** @type {import('next').NextConfig} */
const nextConfig = { reactStrictMode: true, devIndicators: false };

export default withPWA(nextConfig);
