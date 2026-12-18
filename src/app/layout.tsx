import type { Metadata } from "next";
import { Suspense } from "react";
import DemoShell, { DEMO_CONTENT_ID } from "@/components/ui/DemoShell";
import { STORE, menuTree } from "@/components/ferragem/catalog-data";
import { StoreFooter, StoreHeader } from "@/components/ferragem/StoreChrome";
import s from "@/components/ferragem/ferragem.module.css";
import { ruaFonts } from "@/components/rua/fonts";
import { TemplateFx } from "@/components/templates/TemplateFx";
import { getCatalog } from "@/lib/ferragem-catalog";
import { getCategories } from "@/lib/ferragem-categories";
import { getPages } from "@/lib/store-pages";
import { THEME_SCRIPT } from "@/components/ferragem/theme-store";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${STORE.domain}`),
  title: `${STORE.name} | ${STORE.tagline}`,
  description:
    "Catálogo online de ferragem, ferramentas, materiais elétricos, hidráulicos, tintas e construção com pedido direto pelo WhatsApp.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [categories, products, pages] = await Promise.all([getCategories(), getCatalog(), getPages()]);
  // Páginas criadas no painel: só o link vai para o cabeçalho e o rodapé, não o texto.
  const links = (where: "menu" | "footer") => pages.filter((page) => page[where]).map(({ slug, title }) => ({ slug, title }));
  const menu = menuTree(categories, products);
  return (
    // O script do <head> põe data-theme antes da hidratação: o React não deve reclamar dessa diferença.
    <html lang="pt-BR" className={`scroll-smooth ${ruaFonts}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="antialiased">
        <DemoShell>
          <div id="ferragem-root" className={`${s.page} ${ruaFonts}`}>
            <TemplateFx rootId="ferragem-root" />
            <Suspense fallback={null}>
              <StoreHeader categories={menu} pages={links("menu")} />
            </Suspense>
            <main id={DEMO_CONTENT_ID}>{children}</main>
            <StoreFooter pages={links("footer")} />
          </div>
        </DemoShell>
      </body>
    </html>
  );
}
