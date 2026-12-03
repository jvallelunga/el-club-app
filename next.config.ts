import type { NextConfig } from "next";
import { BODY_ACCION_MAX } from "./src/dominio/socios";

const nextConfig: NextConfig = {
  // El default de Next es 1 MB y lo lee de experimental.serverActions.
  // Una foto de socio (y un escudo) llega a 2 MB.
  experimental: {
    serverActions: {
      bodySizeLimit: BODY_ACCION_MAX,
    },
  },
  // next dev no genera AGENTS.md: las instrucciones para agentes viven en CLAUDE.md.
  agentRules: false,
  turbopack: {
    // clsx (lo trae class-variance-authority) se resuelve con cn, así la app
    // usa una sola implementación para combinar clases.
    resolveAlias: {
      clsx: "cn",
      "tailwind-merge": "cn",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
