import { hasSession } from "@/lib/ferragem-auth";
import { orderPdf, pdfResponse } from "@/lib/order-pdf";
import { findOrder, objectId } from "@/lib/orders";

/** PDF do pedido para a loja. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await hasSession())) return new Response("Entre no painel para abrir este pedido.", { status: 401 });
  const _id = objectId((await params).id);
  const order = _id && (await findOrder({ _id }));
  if (!order) return new Response("Pedido não encontrado.", { status: 404 });
  return pdfResponse(order, await orderPdf(order), new URL(request.url).searchParams.has("baixar"));
}
