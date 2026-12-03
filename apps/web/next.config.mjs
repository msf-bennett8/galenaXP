/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@galena-xp/ui', '@galena-xp/shared', '@galena-xp/database'],
};
export default nextConfig;