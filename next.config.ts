import type { NextConfig } from 'next'

// No experimental flags. `experimental.clientRouterFilter` defaults to `true`
// as soon as the `app/` directory exists, which is what this reproduction relies on.
const nextConfig: NextConfig = {
  reactStrictMode: true,
}

export default nextConfig
