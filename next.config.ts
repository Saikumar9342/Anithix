import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep existing shared portfolio URL query bytes in public-mode proxy redirects.
  skipProxyUrlNormalize: process.env.NEXT_PUBLIC_ANITHIX_SITE_MODE === 'public',
};

export default nextConfig;
