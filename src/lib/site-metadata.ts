import type { Metadata } from "next";
import { STORE } from "@/components/ferragem/catalog-data";

const previewImage = "/images/ferragem/hero-obra.webp";

export function nexuSyncMetadata({
  title,
  description,
  path,
  image = previewImage,
  noindex = false,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  /** Keeps the page out of search results (links on it are still followed). */
  noindex?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      type: "website",
      locale: "pt_BR",
      siteName: STORE.name,
      url: path,
      images: [{ url: image, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}
