import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  async redirects() {
    return [
      {
        source: "/templates/ferragem-total",
        destination: "/",
        permanent: false,
      },
      {
        source: "/templates/ferragem-total/:path*",
        destination: "/:path*",
        permanent: false,
      },
    ];
  },
  webpack(config) {
    config.module.rules.push({
      test: /[\\/]globals\.css$/,
      enforce: "pre",
      use: ["@tailwindcss/turbopack"],
    });
    return config;
  },
  turbopack: {
    rules: {
      // IMPORTANTE: somente globals.css entra aqui.
      // Se usar "*.css", o Turbopack desativa o CSS Modules (ferragem.module.css / painel.module.css) e quebra todo o layout!
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
