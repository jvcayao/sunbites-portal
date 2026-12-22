import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // MSW's CJS build requires these ESM-only packages; list them so next/jest
  // transpiles them during tests instead of failing on bare ESM syntax.
  transpilePackages: [
    "rettime",
    "until-async",
    "headers-polyfill",
    "@open-draft/deferred-promise",
  ],
  reactCompiler: {
    environment: { enablePreserveExistingMemoizationGuarantees: true },
  },
  images: {
    remotePatterns: [
      // Local dev — MinIO at localhost:9000, bucket sunbites-dev
      {
        protocol: "http",
        hostname: "localhost",
        port: "9000",
        pathname: "/sunbites-dev/**",
      },
      // Production — AWS S3 (narrow to application bucket once production name is known)
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      // Production — DigitalOcean Spaces (narrow to application space once name is known)
      {
        protocol: "https",
        hostname: "*.digitaloceanspaces.com",
      },
      // Production — custom CDN / Laravel Cloud app URL
      {
        protocol: "https",
        hostname: "*.sunbites.com.ph",
      },
    ],
  },

  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    const reverbHost = process.env.NEXT_PUBLIC_REVERB_HOST ?? "";
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
    const apiOrigin = apiUrl ? new URL(apiUrl).origin : "";

    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.google.com https://www.gstatic.com`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "frame-src https://www.google.com",
      `connect-src 'self' ${apiOrigin} ws://${reverbHost} wss://${reverbHost} https://www.google.com`,
      "frame-ancestors 'none'",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
};

export default nextConfig;
