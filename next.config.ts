import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  allowedDevOrigins: [
    "sukacerita.farelaja231.my.id",
    "10.5.50.7",
    "localhost",
    "127.0.0.1",
  ],
  experimental: {
    serverActions: {
      allowedOrigins: [
        "sukacerita.farelaja231.my.id",
        "localhost:3500",
        "127.0.0.1:3500",
        "10.5.50.7:3500",
      ],
      bodySizeLimit: "6mb",
    },
  },
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
