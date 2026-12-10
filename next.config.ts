import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "/" has no page of its own: send visitors straight to sign-in
  // (/authentication already sends signed-in users to /dashboard)
  async redirects() {
    return [
      {
        source: "/",
        destination: "/authentication",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
