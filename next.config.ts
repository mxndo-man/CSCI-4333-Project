import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // mysql2 must stay a Node dependency, never bundled for the browser.
  serverExternalPackages: ["mysql2"],
};

export default nextConfig;
