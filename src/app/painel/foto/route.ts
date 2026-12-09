import { revalidateTag } from "next/cache";
import sharp from "sharp";
import { CATALOG_TAG, dropPhoto, savePhoto, setPhotoBySku } from "@/lib/ferragem-catalog";
import { hasSession } from "@/lib/ferragem-auth";

const MAX_BYTES = 12 * 1024 * 1024;
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Recebe a foto, confere que é imagem, endireita, reduz e converte para WebP (sem os dados da câmera).
 * Com `sku`, já troca a foto do produto: é o envio em lote, com o código no nome do arquivo.
 * Com `tipo=icone`, é o ícone de uma categoria: fica pequeno e mantém o fundo transparente.
 */
export async function POST(request: Request) {
  if (!(await hasSession())) return json({ error: "expirou" }, 401);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 100_000) return json({ error: "A foto passa de 12 MB." }, 413);
  const form = await request.formData().catch(() => null);
  const file = form?.get("foto");
  if (!(file instanceof File) || file.size === 0) return json({ error: "Escolha uma foto." }, 400);
  if (file.size > MAX_BYTES) return json({ error: "A foto passa de 12 MB." }, 413);
  const sku = String(form?.get("sku") ?? "").toUpperCase();
  const icon = form?.get("tipo") === "icone";

  let webp: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 });
    const { format } = await image.metadata();
    // Ícone também aceita SVG: vira WebP aqui, então o arquivo original nunca vai para a loja.
    if (!format || ![...["jpeg", "png", "webp", "avif", "heif"], ...(icon ? ["svg"] : [])].includes(format)) throw new Error("format");
    webp = icon
      ? await image.rotate().resize(256, 256, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toBuffer()
      : await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).webp({ quality: 82 }).toBuffer();
  } catch {
    return json({ error: "Não conseguimos ler essa foto. Use JPG, PNG ou WebP." }, 400);
  }
  try {
    const path = await savePhoto(webp);
    if (!sku || icon) return json({ path });
    const name = await setPhotoBySku(sku, path);
    if (!name) {
      await dropPhoto(path);
      return json({ error: `Nenhum produto com o código ${sku}.` }, 404);
    }
    revalidateTag(CATALOG_TAG, { expire: 0 });
    return json({ path, name });
  } catch {
    return json({ error: "Não conseguimos guardar a foto agora. Tente de novo." }, 503);
  }
}
