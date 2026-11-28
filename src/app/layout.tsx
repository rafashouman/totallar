import type { Metadata } from "next";
import { Suspense } from "react";
import DemoShell, { DEMO_CONTENT_ID } from "@/components/ui/DemoShell";
import { STORE } from "@/components/ferragem/catalog-data";
import { StoreFooter, StoreHeader } from "@/components/ferragem/StoreChrome";
import s from "@/components/ferragem/ferragem.module.css";
import { ruaFonts } from "@/components/rua/fonts";
import { TemplateFx } from "@/components/templates/TemplateFx";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${STORE.demoDomain}`),
  title: `${STORE.name} | ${STORE.tagline}`,
  description:
    "Catálogo online de ferragem, ferramentas, materiais elétricos, hidráulicos, tintas e construção com pedido direto pelo WhatsApp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`scroll-smooth ${ruaFonts}`}>
      <body className="antialiased">
        <DemoShell>
          <div id="ferragem-root" className={`${s.page} ${ruaFonts}`}>
            <TemplateFx rootId="ferragem-root" />
            <Suspense fallback={null}>
              <StoreHeader />
            </Suspense>
            <main id={DEMO_CONTENT_ID}>{children}</main>
            <StoreFooter />
          </div>
        </DemoShell>
      </body>
    </html>
  );
}
