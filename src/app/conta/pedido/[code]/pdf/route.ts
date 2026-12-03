import { currentCustomer } from "@/lib/customer-auth";
import { orderPdf, pdfResponse } from "@/lib/order-pdf";
import { findOrder } from "@/lib/orders";

/** PDF do pedido para o cliente logado: só os pedidos da própria conta. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const customer = await currentCustomer();
  if (!customer) return new Response("Entre na sua conta para abrir este pedido.", { status: 401 });
  const order = await findOrder({ code: (await params).code, customerId: customer._id });
  if (!order) return new Response("Pedido não encontrado.", { status: 404 });
  return pdfResponse(order, await orderPdf(order));
}
