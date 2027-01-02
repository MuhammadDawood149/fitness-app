import type { NextConfig } from 'next';

// Plain files: every page is made when the site is built, so it is fast and free to host.
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  typedRoutes: false,
};
export default config;
