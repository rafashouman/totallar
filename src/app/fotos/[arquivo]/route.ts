import { readPhoto } from "@/lib/ferragem-catalog";

/** Foto de produto enviada pelo painel. O nome nunca se repete, então o navegador pode guardar para sempre. */
export async function GET(_request: Request, { params }: { params: Promise<{ arquivo: string }> }) {
  const data = await readPhoto(`/fotos/${(await params).arquivo}`).catch(() => null);
  if (!data) return new Response("Foto não encontrada", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
