import type { NextConfig } from "next";
import path from "node:path";
import createNextIntlPlugin from "next-intl/plugin";

// Inclui todos os arquivos do pdfkit (fontes e chunks carregados dinamicamente)
const arquivosPdfkit = [
  "./node_modules/pdfkit/package.json",
  "./node_modules/pdfkit/js/**/*",
];

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@react-pdf/renderer", "qrcode", "pdfkit"],
  outputFileTracingRoot: path.resolve(process.cwd()),
  outputFileTracingIncludes: {
    "/api/pdf/etiquetas": arquivosPdfkit,
    "/api/pdf/ficha/[tipo]/[id]": arquivosPdfkit,
    "/api/pdf/inventario/[id]/folha": arquivosPdfkit,
    "/api/pdf/inventario/[id]/relatorio": arquivosPdfkit,
    "/api/exportar/[recurso]": arquivosPdfkit,
    "/api/pdf/transferencia/[id]/romaneio": arquivosPdfkit,
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
      ],
    }];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
export default withNextIntl(config);
