"use client";

import { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { listFerragemStock } from "@/app/actions/ferragemPainel";
import { pairs, stalled, weekdays } from "@/components/gestao/insights";
import type { ResultOrder, StockLevel } from "@/components/gestao/model";
import { categoryNames, money, stockKeysOf, type Category, type Product } from "./catalog-data";
import { ChartCard, ColumnChart, RankChart } from "./Graficos";
import { paymentLabel } from "./order-model";
import { csvMoney, dateOf, downloadCsv, whenOf } from "./panel-utils";
import { PeriodBar, useReport } from "./Periodo";
import type { AdminProduct } from "./product-form";
import { buckets, changeText, daysBetween, hourLabel, longDay, report, saleHour } from "./sales-report";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const compact = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const whole = (value: number) => Math.round(value).toLocaleString("pt-BR");
const salesCount = (count: number) => `${count} ${count === 1 ? "venda" : "vendas"}`;

/** Dashboard de vendas: só pedidos fechados. */
export function VendasTab({ products, categories, onExpired }: { products: readonly AdminProduct[] | null; categories: readonly Category[] | null; onExpired: () => void }) {
  const state = useReport(onExpired);
  const { data, error, loading } = state;
  const [metric, setMetric] = useState<"valor" | "vendas">("valor");
  const [stock, setStock] = useState<StockLevel[] | undefined>();

  useEffect(() => {
    let alive = true;
    listFerragemStock().then((snapshot) => { if (alive && snapshot) setStock(snapshot.levels); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const view = useMemo(() => {
    if (!data) return null;
    const { period } = data;
    const sales = data.report.sales;
    const days = daysBetween(period.from, period.to);
    // Fim do período em Brasília: a referência das leituras por janela de dias.
    const end = new Date(`${period.to}T23:59:59.999-03:00`).getTime();
    const results: ResultOrder[] = sales.map((sale) => ({
      at: sale.closedAt, total: sale.amount, state: "concluido",
      items: sale.items.map((item) => ({ key: item.sku || item.name, name: item.name, qty: item.qty, total: item.total })),
    }));
    const byHour = Array.from({ length: 24 }, () => 0);
    sales.forEach((sale) => { byHour[saleHour(sale.orderedAt)] += 1; });
    const onSale = (products ?? []).filter((product) => product.active).map((product) => ({ key: product.sku, name: product.name }));
    return {
      sales, period, byHour, numbers: report(sales, categoryNames(categories ?? [])), chart: buckets(sales, period),
      week: weekdays(results, end, Math.max(7, days)), together: pairs(results, end, days), idle: stalled(results, onSale, end, days, stock && productLevels(products ?? [], stock)),
    };
  }, [data, products, stock, categories]);

  const previous = data?.report.previous ?? null;
  const range = view ? (view.period.from === view.period.to ? longDay(view.period.from) : `${longDay(view.period.from)} a ${longDay(view.period.to)}`) : "";

  function exportSales() {
    if (!view) return;
    downloadCsv(`vendas-${view.period.from}-a-${view.period.to}.csv`, [
      ["Pedido", "Fechado em", "Cliente", "Bairro", "Origem", "Recebimento", "Pagamento", "Produtos", "Frete", "Desconto", "Valor recebido"],
      ...view.sales.map((sale) => [
        sale.code, whenOf(sale.closedAt).replace(", ", " "), sale.customer, sale.district, sale.origin === "balcao" ? "Lançado pela loja" : "Site",
        sale.mode === "entrega" ? "Entrega" : "Retirada", paymentLabel[sale.method], sale.items.map((item) => `${item.qty}x ${item.name}`).join(" | "),
        csvMoney(sale.freight), csvMoney(sale.discount), csvMoney(sale.amount),
      ]),
    ]);
  }

  function exportProducts() {
    if (!view) return;
    downloadCsv(`produtos-vendidos-${view.period.from}-a-${view.period.to}.csv`, [
      ["Código", "Produto", "Quantidade", "Vendido", "Custo", "Margem"],
      ...view.numbers.products.map((row) => [row.sku, row.name, row.qty, csvMoney(row.total), row.cost === null ? "" : csvMoney(row.cost), row.cost === null ? "" : csvMoney(row.total - row.cost)]),
    ]);
  }

  return (
    <section aria-label="Vendas" aria-busy={loading}>
      <PeriodBar {...state} />
      {error && <p className={s.fieldError} role="alert">{error}</p>}
      {!view ? <p className={p.empty}>{error ? "Sem dados para mostrar." : "Somando as vendas…"}</p> : (
        <div className={p.dash} data-loading={loading || undefined}>
          <div className={p.hero}>
            <div>
              <p>Vendido · {range}</p>
              <strong>{money(view.numbers.amount)}</strong>
              <span>{changeText(view.numbers.amount, previous?.amount ?? null)}</span>
            </div>
            <dl>
              <div><dt>Vendas</dt><dd>{view.numbers.count}</dd><span>{previous ? changeText(view.numbers.count, previous.count) : `${view.numbers.units} unidades`}</span></div>
              <div><dt>Ticket médio</dt><dd>{money(view.numbers.ticket)}</dd><span>{view.numbers.units} unidades vendidas</span></div>
              <div><dt>Fretes</dt><dd>{money(view.numbers.freight)}</dd><span>{view.numbers.discount ? `${money(view.numbers.discount)} em descontos` : "nenhum desconto"}</span></div>
              <div>
                <dt>Margem bruta</dt>
                <dd>{view.numbers.margin ? money(view.numbers.margin.value) : "—"}</dd>
                <span>{view.numbers.margin ? `${Math.round(view.numbers.margin.rate * 100)}%, em ${view.numbers.margin.sales} de ${salesCount(view.numbers.count)} com custo` : "cadastre o custo dos produtos"}</span>
              </div>
            </dl>
          </div>

          {view.sales.length === 0 ? (
            <p className={p.empty}>Nenhuma venda neste período. Um pedido vira venda quando você o marca como entregue ou retirado.</p>
          ) : (
            <div className={p.charts}>
              <ChartCard
                wide
                title={metric === "valor" ? `Vendido por ${view.chart.unit}` : `Vendas por ${view.chart.unit}`}
                actions={(
                  <div className={p.segmented} role="group" aria-label="Medida do gráfico">
                    <button type="button" aria-pressed={metric === "valor"} onClick={() => setMetric("valor")}>Valor</button>
                    <button type="button" aria-pressed={metric === "vendas"} onClick={() => setMetric("vendas")}>Quantidade</button>
                  </div>
                )}
              >
                <ColumnChart
                  key={metric}
                  label={`Vendas, ${range}`}
                  whole={metric === "vendas"}
                  format={metric === "valor" ? compact : whole}
                  columns={view.chart.list.map((bucket) => ({
                    key: bucket.key, label: bucket.label, value: metric === "valor" ? bucket.amount : bucket.count,
                    text: metric === "valor" ? money(bucket.amount) : salesCount(bucket.count),
                    detail: `${bucket.detail} · ${metric === "valor" ? salesCount(bucket.count) : money(bucket.amount)}`,
                  }))}
                />
                <details className={p.history}>
                  <summary>Ver em tabela</summary>
                  <div className={p.tableWrap}>
                    <table className={p.table}>
                      <thead><tr><th scope="col">Período</th><th scope="col">Vendas</th><th scope="col">Valor</th></tr></thead>
                      <tbody>{view.chart.list.map((bucket) => <tr key={bucket.key}><th scope="row">{bucket.detail}</th><td>{bucket.count}</td><td>{money(bucket.amount)}</td></tr>)}</tbody>
                    </table>
                  </div>
                </details>
              </ChartCard>

              <ChartCard
                title="Mais vendidos"
                note="Em valor, já com os descontos."
                actions={<button type="button" className={p.ghost} onClick={exportProducts}><Download size={16} aria-hidden="true" />CSV<span className={s.srOnly}> por produto</span></button>}
              >
                <RankChart rows={view.numbers.products.slice(0, 8).map((row) => ({ key: row.sku || row.name, name: row.name, value: row.total, note: `${row.qty} un.` }))} format={money} empty="Sem produtos no período." />
              </ChartCard>
              <ChartCard title="Por categoria"><RankChart rows={view.numbers.categories} format={money} empty="Sem produtos no período." /></ChartCard>
              <ChartCard title="Como pagaram"><RankChart rows={view.numbers.payments} format={money} empty="Sem vendas." /></ChartCard>
              <ChartCard title="De onde veio"><RankChart rows={view.numbers.channels} format={money} empty="Sem vendas." /></ChartCard>
              <ChartCard title="Bairros que mais compram" note="Só entregas."><RankChart rows={view.numbers.districts} format={money} empty="Nenhuma entrega no período." /></ChartCard>
              <ChartCard title="Dia da semana" note={view.week.best ? `Mais forte: ${view.week.best.label}.` : undefined}>
                <RankChart rows={view.week.rows.map((row) => ({ key: row.id, name: row.label, value: row.revenue, note: salesCount(row.count) }))} format={money} empty="Sem vendas." />
              </ChartCard>
              <ChartCard wide title="Hora em que o pedido foi feito">
                <ColumnChart
                  whole
                  label="Pedidos vendidos por hora do dia"
                  format={whole}
                  columns={view.byHour.map((value, hour) => ({ key: String(hour), label: hourLabel(hour), value, text: `${value} ${value === 1 ? "pedido" : "pedidos"}`, detail: `das ${hourLabel(hour)} às ${hourLabel((hour + 1) % 24)}` }))}
                />
              </ChartCard>
              <ChartCard title="Saem juntos" note="Boa pista para kit ou sugestão no balcão.">
                {view.together.length === 0 ? <p className={p.muted}>Ainda não há combinações repetidas.</p> : (
                  <ul className={p.plainList}>{view.together.map((pair) => <li key={`${pair.a}${pair.b}`}><span>{pair.a} + {pair.b}</span><b>{pair.count}x</b></li>)}</ul>
                )}
              </ChartCard>
              <ChartCard title="Parados" note="Na loja, sem venda no período.">
                {view.idle.length === 0 ? <p className={p.muted}>Todos os produtos venderam.</p> : (
                  <ul className={p.plainList}>{view.idle.slice(0, 8).map((item) => <li key={item.key}><span>{item.name}</span><b>{item.stock === null ? "" : `${item.stock} em estoque`}</b></li>)}</ul>
                )}
                {view.idle.length > 8 && <p className={p.muted}>E mais {view.idle.length - 8}.</p>}
              </ChartCard>

              <ChartCard wide title="Vendas do período" actions={<button type="button" className={p.ghost} onClick={exportSales}><Download size={16} aria-hidden="true" />Exportar CSV</button>}>
                <div className={p.tableWrap}>
                  <table className={p.table}>
                    <caption className={s.srOnly}>Vendas, {range}</caption>
                    <thead><tr><th scope="col">Pedido</th><th scope="col">Fechado</th><th scope="col">Cliente</th><th scope="col">Pagamento</th><th scope="col">Itens</th><th scope="col">Valor</th></tr></thead>
                    <tbody>
                      {view.sales.slice(0, 100).map((sale) => (
                        <tr key={sale.id}>
                          <th scope="row">{sale.code}</th><td>{dateOf(sale.closedAt)}</td><td>{sale.customer}</td><td>{paymentLabel[sale.method]}</td>
                          <td>{sale.items.reduce((sum, item) => sum + item.qty, 0)}</td><td>{money(sale.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {view.sales.length > 100 && <p className={p.muted}>Mostrando as 100 mais recentes de {view.sales.length}. O CSV traz todas.</p>}
              </ChartCard>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Saldo de cada produto pelo código; com variação, a soma das opções. Combo fica de fora: o saldo dele é o dos itens. */
function productLevels(products: readonly Pick<Product, "sku" | "combo" | "variation">[], levels: readonly StockLevel[]): StockLevel[] {
  const byKey = new Map(levels.map((level) => [level.key, level]));
  return products.flatMap((product) => {
    const own = stockKeysOf(product).flatMap(({ key }) => byKey.get(key) ?? []);
    if (!own.length) return [];
    return [{
      key: product.sku, qty: own.reduce((sum, level) => sum + level.qty, 0), min: own.reduce((sum, level) => sum + level.min, 0),
      updatedAt: Math.max(...own.map((level) => level.updatedAt)),
    }];
  });
}
