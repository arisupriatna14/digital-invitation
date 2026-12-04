/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dashboard lama pindah ke /planner
  async redirects() {
    return [{ source: "/dashboard-invitation", destination: "/planner", permanent: true }];
  },
  images: {
    remotePatterns: [
      { hostname: "placehold.co" },
      { hostname: "via.placeholder.com" },
    ],
  },
};

export default nextConfig;
