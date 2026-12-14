/** @type {import('next').NextConfig} */
const nextConfig = {
  output: process.env.CPANEL_BUILD === "1" ? "standalone" : undefined,
  outputFileTracingExcludes: {
    "/*": ["./data/**/*", "./database/**/*", "./uploads/**/*"],
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["mysql2"],
};

export default nextConfig;
