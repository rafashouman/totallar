import { orderPdf, pdfResponse } from "@/lib/order-pdf";
import { findShared } from "@/lib/orders";

/** PDF do pedido pelo link secreto que a loja manda ao cliente. Vale 30 dias. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const order = await findShared((await params).token);
  if (!order) return new Response("Este link não existe ou venceu. Peça um novo para a loja.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" } });
  return pdfResponse(order, await orderPdf(order));
}
