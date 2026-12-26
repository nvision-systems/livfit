/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  transpilePackages: ['@livfit/ui', '@livfit/lib'],
};

module.exports = nextConfig;
