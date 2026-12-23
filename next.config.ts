import { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  images: {
    // Las fotos llevan fecha en el nombre y nunca se sobrescriben: se guardan 31
    // días (antes 4 h), para no volver a optimizarlas a cada rato. No quitar tamaños
    // de `deviceSizes`: rompería las fotos en páginas que ya estén abiertas.
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [
          {
            type: "host",
            value: "heycookie.mx",
          },
        ],
        destination: "/es",
        permanent: true,
      },
      {
        source: "/",
        has: [
          {
            type: "host",
            value: "www.heycookie.mx",
          },
        ],
        destination: "/es",
        permanent: true,
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
