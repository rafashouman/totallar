"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Boxes, ChartColumn, Wallet, ClipboardList, CreditCard, Drill, FileSpreadsheet, FileText, FolderTree, GalleryHorizontal, Handshake, LogOut, Package, RefreshCw, SlidersHorizontal, Truck, Type, Users, Wrench, type LucideIcon } from "lucide-react";
import { listFerragemOrders, listFerragemStock, loginFerragem, logoutFerragem, moveFerragemStock, setFerragemStockMin } from "@/app/actions/ferragemPainel";
import { listFerragemCategories } from "@/app/actions/ferragemCategorias";
import { listFerragemProducts } from "@/app/actions/ferragemProdutos";
import { listFerragemServices } from "@/app/actions/ferragemServicos";
import { listFerragemVariations } from "@/app/actions/ferragemVariacoes";
import { EstoqueView } from "@/components/gestao/EstoqueView";
import type { StockAdapter } from "@/components/gestao/model";
import { DEMO_PAYMENT_LINK, STORE, categoryNames, stockKeysOf, variationOf, type Category } from "./catalog-data";
import { BannersTab } from "./BannersTab";
import { CategoriasAdmin } from "./CategoriasAdmin";
import { ClientesTab } from "./ClientesTab";
import { EntregasTab } from "./EntregasTab";
import { PagamentoTab } from "./PagamentoTab";
import { PedidosTab, type FilterId } from "./PedidosTab";
import { ProdutosAdmin } from "./ProdutosAdmin";
import { RelatorioTab } from "./RelatorioTab";
import { TextBannersTab } from "./TextBannersTab";
import { LocacaoAdmin } from "./LocacaoAdmin";
import { LocacaoPageTab } from "./LocacaoPageTab";
import { PaginasAdmin } from "./PaginasAdmin";
import { ServicesPageTab } from "./ServicesPageTab";
import { ServicosAdmin } from "./ServicosAdmin";
import { VariacoesAdmin } from "./VariacoesAdmin";
import { VendasTab } from "./VendasTab";
import type { PanelOrder } from "./order-model";
import type { AdminProduct } from "./product-form";
import type { AdminService } from "./service-form";
import type { VariationType } from "./variation-form";
import s from "./ferragem.module.css";
import p from "./painel.module.css";

const REFRESH_MS = 20_000;

const TABS = [
  { id: "pedidos", label: "Pedidos", icon: ClipboardList },
  { id: "vendas", label: "Vendas", icon: ChartColumn },
  { id: "relatorios", label: "Relatórios", icon: FileSpreadsheet },
  { id: "produtos", label: "Produtos", icon: Package },
  { id: "variacoes", label: "Variações", icon: SlidersHorizontal },
  { id: "categorias", label: "Categorias", icon: FolderTree },
  { id: "servicos", label: "Serviços", icon: Wrench },
  { id: "locacao", label: "Locação", icon: Drill },
  { id: "banners", label: "Banners de produto", icon: Package },
  { id: "banners-texto", label: "Banners de texto", icon: Type },
  { id: "servicos-pagina", label: "Página de serviços", icon: Handshake },
  { id: "locacao-pagina", label: "Página de locação", icon: Drill },
  { id: "paginas", label: "Outras páginas", icon: FileText },
  { id: "estoque", label: "Estoque", icon: Boxes },
  { id: "entregas", label: "Entregas", icon: Truck },
  { id: "pagamento", label: "Pagamento", icon: CreditCard },
  { id: "clientes", label: "Clientes", icon: Users },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[];
type TabId = (typeof TABS)[number]["id"];

/** Abas agrupadas numa só, com uma segunda linha de abas: produtos (com variações e categorias), financeiro, banners (de produto e de texto) e páginas. */
const GROUPS = [
  { id: "grupo-produtos", label: "Produtos", icon: Package, tabs: ["produtos", "variacoes", "categorias"] },
  { id: "financeiro", label: "Financeiro", icon: Wallet, tabs: ["vendas", "relatorios", "pagamento"] },
  { id: "grupo-banners", label: "Banners", icon: GalleryHorizontal, tabs: ["banners", "banners-texto"] },
  { id: "grupo-paginas", label: "Páginas", icon: FileText, tabs: ["servicos-pagina", "locacao-pagina", "paginas"] },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon; tabs: readonly TabId[] }[];
type Group = (typeof GROUPS)[number];
type GroupId = Group["id"];
const groupOf = (tab: TabId): Group | undefined => GROUPS.find((group) => (group.tabs as readonly TabId[]).includes(tab));
/** Cada grupo entra no lugar da primeira aba dele. */
type NavItem = { id: TabId | GroupId; label: string; icon: LucideIcon };
const NAV: readonly NavItem[] = TABS.flatMap((item): NavItem[] => {
  const group = groupOf(item.id);
  if (!group) return [item];
  return group.tabs[0] === item.id ? [group] : [];
});

const STOCK: StockAdapter = { load: listFerragemStock, move: moveFerragemStock, setMin: setFerragemStockMin };

export function Painel() {
  const [view, setView] = useState<"abrindo" | "login" | "painel">("abrindo");
  const [tab, setTab] = useState<TabId>("pedidos");
  const [lastInGroup, setLastInGroup] = useState<Partial<Record<GroupId, TabId>>>({});
  const [orders, setOrders] = useState<PanelOrder[] | null>(null);
  const [mail, setMail] = useState(false);
  const [paymentLink, setPaymentLink] = useState(DEMO_PAYMENT_LINK);
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [services, setServices] = useState<AdminService[] | null>(null);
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
  const tabsRef = useRef<HTMLElement | null>(null);

  // No celular a faixa de abas rola para o lado: a aba aberta fica sempre à vista.
  useEffect(() => {
    tabsRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [tab, view]);

  const toLogin = useCallback((message = "") => {
    known.current = null;
    setOrders(null);
    setProducts(null);
    setCategories(null);
    setServices(null);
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
      const [list, offered, types] = await Promise.all([listFerragemProducts(), listFerragemServices(), listFerragemVariations()]);
      if (list === null || offered === null || types === null) { expired(); return; }
      setProducts(list);
      setServices(offered);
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

      <nav ref={tabsRef} className={p.tabs} aria-label="Áreas do painel">
        {NAV.map(({ id, label, icon: Icon }) => {
          const group = GROUPS.find((item) => item.id === id);
          const current = group ? groupOf(tab)?.id === group.id : tab === id;
          return (
            <button key={id} type="button" aria-current={current ? "page" : undefined} onClick={() => setTab(group ? (lastInGroup[group.id] ?? group.tabs[0]) : (id as TabId))}>
              <Icon size={16} aria-hidden="true" />{label}
              {id === "pedidos" && waiting > 0 && <span>{waiting}<span className={s.srOnly}> novos</span></span>}
            </button>
          );
        })}
      </nav>
      {(() => {
        const group = groupOf(tab);
        if (!group) return null;
        return (
          <nav className={p.subTabs} aria-label={group.label}>
            {TABS.filter((item) => (group.tabs as readonly TabId[]).includes(item.id)).map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => { setTab(id); setLastInGroup((last) => ({ ...last, [group.id]: id })); }}>
                <Icon size={16} aria-hidden="true" />{label}
              </button>
            ))}
          </nav>
        );
      })()}

      {loadError && <p className={s.fieldError} role="alert">{loadError}</p>}

      {tab === "pedidos" && orders && (
        <PedidosTab
          orders={orders} updatedAt={updatedAt} mail={mail} paymentLink={paymentLink} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter}
          notice={notice} setNotice={setNotice} products={products} services={services} reload={load} onExpired={expired}
        />
      )}
      {tab === "vendas" && <VendasTab products={products} categories={categories} onExpired={expired} />}
      {tab === "relatorios" && <RelatorioTab onExpired={expired} onOpen={openOrder} />}
      {tab === "produtos" && (
        <ProdutosAdmin
          products={products} categories={categories} services={services} variations={variations} reload={loadProducts} onExpired={expired}
          onCategories={() => { setTab("categorias"); setLastInGroup((last) => ({ ...last, "grupo-produtos": "categorias" })); }} onServices={() => setTab("servicos")} onVariations={() => { setTab("variacoes"); setLastInGroup((last) => ({ ...last, "grupo-produtos": "variacoes" })); }}
        />
      )}
      {tab === "variacoes" && <VariacoesAdmin types={variations} products={products} reload={loadProducts} onExpired={expired} />}
      {tab === "categorias" && <CategoriasAdmin categories={categories} products={products} reload={loadProducts} onExpired={expired} />}
      {tab === "servicos" && <ServicosAdmin services={services} products={products} reload={loadProducts} onExpired={expired} />}
      {tab === "servicos-pagina" && <ServicesPageTab services={services} onServices={() => setTab("servicos")} onExpired={expired} />}
      {tab === "locacao" && <LocacaoAdmin onExpired={expired} />}
      {tab === "locacao-pagina" && <LocacaoPageTab onExpired={expired} />}
      {tab === "paginas" && <PaginasAdmin onExpired={expired} />}
      {tab === "banners-texto" && <TextBannersTab services={services} onExpired={expired} />}
      {tab === "banners" && <BannersTab products={products} onExpired={expired} />}
      {/* Combo não tem saldo próprio: o estoque é o dos itens. Produto com variação tem uma linha por opção. */}
      {tab === "estoque" && (
        <EstoqueView
          products={(products ?? []).flatMap((product) => stockKeysOf(product).map(({ key, option }) => ({
            key, name: option ? `${product.name} — ${variationOf(product)!.name}: ${option}` : product.name,
            group: categoryNames(categories ?? []).get(product.category) ?? "Sem departamento",
          })))}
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
