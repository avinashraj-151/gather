/** @type {import('next').NextConfig} */
const nextConfig = {
  // cacheComponents is off on purpose: almost every page reads the Supabase
  // auth cookie, and with it on each of those reads needs its own <Suspense>.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Server Actions receive uploaded images. Default limit is 1 MB. Signup sends a
    // logo (up to 2 MB); creating an event sends a banner (5 MB) plus a logo (2 MB).
    // Each file's size is checked again in src/lib/validations/.
    serverActions: { bodySizeLimit: "8mb" },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
};

export default nextConfig;
