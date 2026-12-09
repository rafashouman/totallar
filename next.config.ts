import { execSync } from "node:child_process";
import type { NextConfig } from "next";

// Cada deploy ganha um id próprio (o commit). Assim uma aba aberta antes do deploy
// recarrega a página ao navegar, em vez de pedir arquivos e ações que não existem mais.
function deploymentId() {
  if (process.env.NEXT_DEPLOYMENT_ID) return process.env.NEXT_DEPLOYMENT_ID;
  try {
    return execSync("git rev-parse --short=12 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || undefined;
  } catch {
    return undefined;
  }
}

const nextConfig: NextConfig = {
  output: "standalone",
  deploymentId: deploymentId(),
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
