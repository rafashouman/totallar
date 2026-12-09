"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Boxes, ChartColumn, Wallet, ClipboardList, CreditCard, FileSpreadsheet, FolderTree, GalleryHorizontal, LogOut, Package, RefreshCw, SlidersHorizontal, Truck, Users, type LucideIcon } from "lucide-react";
import { listFerragemOrders, listFerragemStock, loginFerragem, logoutFerragem, moveFerragemStock, setFerragemStockMin } from "@/app/actions/ferragemPainel";
import { listFerragemCategories } from "@/app/actions/ferragemCategorias";
import { listFerragemProducts } from "@/app/actions/ferragemProdutos";
import { listFerragemVariations } from "@/app/actions/ferragemVariacoes";
import { EstoqueView } from "@/components/gestao/EstoqueView";
import type { StockAdapter } from "@/components/gestao/model";
import { DEMO_PAYMENT_LINK, STORE, categoryNames, stockKeysOf, type Category } from "./catalog-data";
import { BannersTab } from "./BannersTab";
import { CategoriasAdmin } from "./CategoriasAdmin";
import { ClientesTab } from "./ClientesTab";
import { EntregasTab } from "./EntregasTab";
import { PagamentoTab } from "./PagamentoTab";
import { PedidosTab, type FilterId } from "./PedidosTab";
import { ProdutosAdmin } from "./ProdutosAdmin";
import { RelatorioTab } from "./RelatorioTab";
import { VariacoesAdmin } from "./VariacoesAdmin";
import { VendasTab } from "./VendasTab";
import type { VariationType } from "./variation-form";
import type { PanelOrder } from "./order-model";
import type { AdminProduct } from "./product-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const REFRESH_MS = 20_000;

const TABS = [
  { id: "pedidos", label: "Pedidos", icon: ClipboardList },
  { id: "vendas", label: "Vendas", icon: ChartColumn },
  { id: "relatorios", label: "Relatórios", icon: FileSpreadsheet },
  { id: "produtos", label: "Produtos", icon: Package },
  { id: "categorias", label: "Categorias", icon: FolderTree },
  { id: "variacoes", label: "Variações", icon: SlidersHorizontal },
  { id: "banners", label: "Banners", icon: GalleryHorizontal },
  { id: "estoque", label: "Estoque", icon: Boxes },
  { id: "entregas", label: "Entregas", icon: Truck },
  { id: "pagamento", label: "Pagamento", icon: CreditCard },
  { id: "clientes", label: "Clientes", icon: Users },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[];
type TabId = (typeof TABS)[number]["id"];

/** Vendas, relatórios e pagamento ficam juntos numa aba só, com uma segunda linha de abas. */
const FINANCE: readonly TabId[] = ["vendas", "relatorios", "pagamento"];
const NAV: readonly { id: TabId | "financeiro"; label: string; icon: LucideIcon }[] = [
  ...TABS.filter((item) => item.id === "pedidos"),
  { id: "financeiro", label: "Financeiro", icon: Wallet },
  ...TABS.filter((item) => item.id !== "pedidos" && !FINANCE.includes(item.id)),
];

const STOCK: StockAdapter = { load: listFerragemStock, move: moveFerragemStock, setMin: setFerragemStockMin };

export function Painel() {
  const [view, setView] = useState<"abrindo" | "login" | "painel">("abrindo");
  const [tab, setTab] = useState<TabId>("pedidos");
  const [lastFinance, setLastFinance] = useState<TabId>("vendas");
  const [orders, setOrders] = useState<PanelOrder[] | null>(null);
  const [mail, setMail] = useState(false);
  const [paymentLink, setPaymentLink] = useState(DEMO_PAYMENT_LINK);
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [variations, setVariations] = useState<VariationType[] | null>(null);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [filter, setFilter] = useState<FilterId>("abertos");
  const [query, setQuery] = useState("");
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [entering, setEntering] = useState(false);
  const known = useRef<Set<string> | null>(null);

  const toLogin = useCallback((message = "") => {
    known.current = null;
    setOrders(null);
    setProducts(null);
    setCategories(null);
    setVariations(null);
    setNotice("");
    setLoadError("");
    setLoginError(message);
    setView("login");
  }, []);
  const expired = useCallback(() => toLogin("Sua sessão terminou. Entre de novo."), [toLogin]);

  const load = useCallback(async () => {
    try {
      const result = await listFerragemOrders();
      if (result === null) {
        toLogin(known.current ? "Sua sessão terminou. Entre de novo." : "");
        return;
      }
      const list = result.orders;
      // Pedido lançado pela própria loja não é novidade para ela.
      const arrived = known.current ? list.filter((order) => order.origin === "site" && !known.current!.has(order.id)).length : 0;
      known.current = new Set(list.map((order) => order.id));
      if (arrived) setNotice(arrived === 1 ? "Chegou 1 pedido novo." : `Chegaram ${arrived} pedidos novos.`);
      setOrders(list);
      setMail(result.mail);
      setPaymentLink(result.paymentLink);
      setUpdatedAt(Date.now());
      setLoadError("");
      setView("painel");
    } catch {
      setLoadError("Não conseguimos buscar os pedidos. Confira a internet e o banco de dados.");
      setView((current) => (current === "login" ? "login" : "painel"));
    }
  }, [toLogin]);

  const loadProducts = useCallback(async () => {
    try {
      // Categorias primeiro: na primeira abertura elas gravam a lista inicial.
      const groups = await listFerragemCategories();
      if (groups === null) { expired(); return; }
      setCategories(groups);
      const [list, types] = await Promise.all([listFerragemProducts(), listFerragemVariations()]);
      if (list === null || types === null) { expired(); return; }
      setProducts(list);
      setVariations(types);
    } catch {
      setLoadError("Não conseguimos buscar os produtos. Confira a internet e o banco de dados.");
    }
  }, [expired]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    return () => window.clearTimeout(first);
  }, [load]);

  useEffect(() => {
    if (view !== "painel") return;
    const first = window.setTimeout(loadProducts, 0);
    const refresh = () => {
      if (document.visibilityState === "visible") load();
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [view, load, loadProducts]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    setEntering(true);
    try {
      const result = await loginFerragem(user, password);
      if (!result.ok) {
        setLoginError(result.error ?? "Não foi possível entrar.");
        return;
      }
      setPassword("");
      await load();
    } catch {
      setLoginError("Sem conexão. Confira a internet e tente de novo.");
    } finally {
      setEntering(false);
    }
  }

  async function logout() {
    try {
      await logoutFerragem();
      toLogin();
    } catch {
      setNotice("Não foi possível sair. Tente de novo.");
    }
  }

  if (view === "abrindo") {
    return (
      <div className={p.wrapNarrow}>
        <h1 className={s.cartTitle}>Painel da loja</h1>
        <p>Abrindo o painel…</p>
      </div>
    );
  }

  if (view === "login") {
    return (
      <div className={p.wrapNarrow}>
        <p className={s.kicker}>{STORE.name} · área da loja</p>
        <h1 className={s.cartTitle}>Painel da loja</h1>
        <form className={p.login} onSubmit={login}>
          <div className={s.addressField}>
            <label htmlFor="painel-login">Login</label>
            <input id="painel-login" value={user} onChange={(event) => setUser(event.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={80} required />
          </div>
          <div className={s.addressField}>
            <label htmlFor="painel-senha">Senha</label>
            <input id="painel-senha" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" maxLength={200} required />
          </div>
          {loginError && <p className={s.fieldError} role="alert">{loginError}</p>}
          <button type="submit" className={s.primary} disabled={entering}>{entering ? "Entrando…" : "Entrar"}</button>
        </form>
      </div>
    );
  }

  const waiting = orders?.filter((order) => order.status === "novo").length ?? 0;
  const openOrder = (code: string) => { setFilter("todos"); setQuery(code); setTab("pedidos"); window.scrollTo({ top: 0 }); };

  return (
    <div className={p.panel}>
      <div className={p.head}>
        <div>
          <p className={s.kicker}>{STORE.name} · área da loja</p>
          <h1 className={s.cartTitle}>{TABS.find((item) => item.id === tab)!.label}</h1>
        </div>
        <div className={p.headActions}>
          <button type="button" className={p.ghost} onClick={() => { load(); loadProducts(); }}><RefreshCw size={18} aria-hidden="true" />Atualizar</button>
          <button type="button" className={p.ghost} onClick={logout}><LogOut size={18} aria-hidden="true" />Sair</button>
        </div>
      </div>

      <nav className={p.tabs} aria-label="Áreas do painel">
        {NAV.map(({ id, label, icon: Icon }) => {
          const current = id === "financeiro" ? FINANCE.includes(tab) : tab === id;
          return (
            <button key={id} type="button" aria-current={current ? "page" : undefined} onClick={() => setTab(id === "financeiro" ? lastFinance : id)}>
              <Icon size={18} aria-hidden="true" />{label}
              {id === "pedidos" && waiting > 0 && <span>{waiting}<span className={s.srOnly}> novos</span></span>}
            </button>
          );
        })}
      </nav>
      {FINANCE.includes(tab) && (
        <nav className={p.subTabs} aria-label="Financeiro">
          {TABS.filter((item) => FINANCE.includes(item.id)).map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => { setTab(id); setLastFinance(id); }}>
              <Icon size={16} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
      )}

      {loadError && <p className={s.fieldError} role="alert">{loadError}</p>}

      {tab === "pedidos" && orders && (
        <PedidosTab
          orders={orders} updatedAt={updatedAt} mail={mail} paymentLink={paymentLink} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter}
          notice={notice} setNotice={setNotice} products={products} reload={load} onExpired={expired}
        />
      )}
      {tab === "vendas" && <VendasTab products={products} categories={categories} onExpired={expired} />}
      {tab === "relatorios" && <RelatorioTab onExpired={expired} onOpen={openOrder} />}
      {tab === "produtos" && <ProdutosAdmin products={products} categories={categories} variations={variations} reload={loadProducts} onExpired={expired} onCategories={() => setTab("categorias")} onVariations={() => setTab("variacoes")} />}
      {tab === "categorias" && <CategoriasAdmin categories={categories} products={products} reload={loadProducts} onExpired={expired} />}
      {tab === "variacoes" && <VariacoesAdmin types={variations} products={products} reload={loadProducts} onExpired={expired} />}
      {tab === "banners" && <BannersTab products={products} onExpired={expired} />}
      {tab === "estoque" && (
        <EstoqueView
          products={(products ?? []).flatMap((product) => {
            const group = categoryNames(categories ?? []).get(product.category) ?? "Sem departamento";
            // Estoque por opção: uma linha por opção, cada uma com o seu saldo.
            return stockKeysOf(product).map(({ key, option }) => ({ key, name: option ? `${product.name} — ${option}` : product.name, group }));
          })}
          adapter={STOCK}
          onExpired={expired}
        />
      )}
      {tab === "entregas" && <EntregasTab onExpired={expired} />}
      {tab === "pagamento" && <PagamentoTab onChange={setPaymentLink} onExpired={expired} />}
      {tab === "clientes" && <ClientesTab onExpired={expired} />}
    </div>
  );
}
