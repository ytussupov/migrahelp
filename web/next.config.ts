import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site used to live on the Vercel production alias; a permanent redirect tells search engines that
  // www.migrahelp.org is the only canonical copy (Search Console reported it as a duplicate).
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "migrahelp-eight.vercel.app" }],
        destination: "https://www.migrahelp.org/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
