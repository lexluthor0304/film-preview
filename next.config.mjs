import path from "node:path";
import { fileURLToPath } from "node:url";
import withSerwist from "@serwist/next";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The picture of links that were shared before January 2027.
  redirects: async () => [
    {
      source: "/negative-viewer-before-after.png",
      destination: "/negative-viewer-before-after.jpg",
      permanent: true,
    },
  ],
  reactStrictMode: true,
  poweredByHeader: false,
  trailingSlash: false,
  compress: true,
  outputFileTracingRoot: __dirname,
  allowedDevOrigins: [
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
    "172.17.*.*",
    "172.18.*.*",
    "172.19.*.*",
    "172.20.*.*",
    "172.21.*.*",
    "172.22.*.*",
    "172.23.*.*",
    "172.24.*.*",
    "172.25.*.*",
    "172.26.*.*",
    "172.27.*.*",
    "172.28.*.*",
    "172.29.*.*",
    "172.30.*.*",
    "172.31.*.*",
    "*.local",
  ],
};

export default withSerwist({
  swSrc: "app/sw.js",
  swDest: "public/sw.js",
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5 MB
})(nextConfig);
