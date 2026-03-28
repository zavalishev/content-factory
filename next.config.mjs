/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    // TODO: Fix types properly later
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
