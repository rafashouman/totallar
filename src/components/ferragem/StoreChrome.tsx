"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Clock, Hammer, Drill, Handshake, MapPin, MessageCircle, Moon, Search, ShoppingCart, Sun, UserRound, X } from "lucide-react";
import { STORE, cartPath, painelPath, storeWhatsApp, type MenuItem } from "./catalog-data";
import { accountHint } from "./account-hint";
import { useCart } from "./cart-store";
import { setTheme, useTheme } from "./theme-store";
import { SEARCH_PARAM, setSearch, syncFiltersFromUrl, useSearch } from "./search-store";
import { CategoryIcon } from "./ProductArt";
import type { PageLink } from "./page-model";
import s from "./ferragem.module.css";

/** Logo da loja ou, sem logo, ícone com nome e slogan. */
function Brand() {
  if (STORE.logo) {
    return (
      <Image
        src={STORE.logo.src}
        width={STORE.logo.width}
        height={STORE.logo.height}
        alt={`${STORE.name}, ${STORE.tagline.toLowerCase()}`}
        className={s.logo}
        priority
        unoptimized
      />
    );
  }
  return (
    <>
      <span className={s.mark} aria-hidden="true">
        <Hammer size={20} strokeWidth={2.25} />
      </span>
      <span className={s.brandText}>
        <span className={s.brandName}>{STORE.name}</span>
        <span className={s.brandTag}>{STORE.tagline}</span>
      </span>
    </>
  );
}

/** Atalho do carrinho com o total de unidades. */
function CartLink() {
  const count = useCart().items.reduce((sum, item) => sum + item.qty, 0);
  const current = usePathname() === cartPath;
  const units = `${count} ${count === 1 ? "unidade" : "unidades"}`;
  return (
    <>
      <Link href={cartPath} className={s.cartButton} aria-current={current ? "page" : undefined}>
        <ShoppingCart size={20} aria-hidden="true" />
        <span className={s.cartLabel}>Carrinho</span>
        {count > 0 && (
          <span className={s.cartCount}>
            {count > 999 ? "999+" : count}
            <span className={s.srOnly}> {count === 1 ? "unidade" : "unidades"}</span>
          </span>
        )}
      </Link>
      <span className={s.srOnly} role="status">{count > 0 ? `Carrinho com ${units}` : ""}</span>
    </>
  );
}

const noop = () => () => {};

/** Entrar ou, para quem já entrou, o primeiro nome. O nome vem de um cookie de leitura: as páginas seguem estáticas. */
function AccountLink() {
  usePathname(); // relê o nome a cada troca de página (depois de entrar ou sair)
  const name = useSyncExternalStore(noop, accountHint, () => "").split(" ")[0];
  return (
    <Link href={name ? "/conta" : "/entrar"} className={s.accountButton} prefetch={false}>
      <UserRound size={20} aria-hidden="true" />
      <span className={s.accountLabel}>{name || "Entrar"}</span>
      {name && <span className={s.srOnly}>, minha conta</span>}
    </Link>
  );
}

/** Alterna entre claro e escuro. A escolha fica salva neste aparelho. */
function ThemeToggle() {
  const theme = useTheme();
  const dark = theme === "escuro";
  return (
    <button
      type="button"
      className={s.themeButton}
      onClick={() => setTheme(dark ? "claro" : "escuro")}
      aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}
      title={dark ? "Tema claro" : "Tema escuro"}
    >
      {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  );
}

/**
 * Busca do topo, em todas as páginas. Na página inicial filtra a lista na hora;
 * nas outras, Enter leva para a página inicial já com a busca feita.
 */
function HeaderSearch() {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const query = useSearch();
  const home = STORE.basePath || "/";
  const onHome = pathname === home;

  useEffect(() => syncFiltersFromUrl(), [pathname, params]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = query.trim();
    if (onHome) {
      document.getElementById("produtos")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    router.push(text ? `${home}?${SEARCH_PARAM}=${encodeURIComponent(text)}#produtos` : home);
  }

  return (
    <form className={s.headerSearch} role="search" onSubmit={submit}>
      <Search size={18} aria-hidden="true" />
      <label htmlFor="busca-topo" className={s.srOnly}>Buscar na loja</label>
      <input
        id="busca-topo"
        type="search"
        enterKeyHint="search"
        value={query}
        maxLength={80}
        onChange={(event) => setSearch(event.target.value, onHome)}
        placeholder="Buscar produto, marca ou código"
        autoComplete="off"
      />
      {query && (
        <button type="button" onClick={() => setSearch("", onHome)} aria-label="Limpar busca" className={s.clear}>
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </form>
  );
}

/** `categories`: o menu já montado (`menuTree`), na ordem do painel. */
export function StoreHeader({ categories, pages }: { categories: readonly MenuItem[]; pages: readonly PageLink[] }) {
  const ref = useRef<HTMLElement>(null);

  // O menu quebra em mais linhas conforme as categorias: o topo da home usa a altura real para caber no resto da tela.
  useLayoutEffect(() => {
    const header = ref.current;
    if (!header) return;
    const measure = () => document.documentElement.style.setProperty("--header-h", `${header.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={ref} className={s.header}>
      <div className={s.headerInner}>
        <Link href={STORE.basePath || "/"} className={s.brand} aria-label={STORE.logo ? `${STORE.name}, início do catálogo` : undefined}>
          <Brand />
        </Link>
        <HeaderSearch />
        {(STORE.city || STORE.hours) && (
          <ul className={s.headerInfo}>
            {STORE.city && <li><MapPin size={15} aria-hidden="true" />{STORE.city}</li>}
            {STORE.hours && <li><Clock size={15} aria-hidden="true" />{STORE.hours}</li>}
          </ul>
        )}
        <a className={s.waButton} href={storeWhatsApp(`Olá! Vim pelo catálogo da ${STORE.name} e quero tirar uma dúvida.`)} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} aria-hidden="true" />
          <span>Falar com a loja</span>
          <span className={s.srOnly}> pelo WhatsApp (abre em nova aba)</span>
        </a>
        <ThemeToggle />
        <AccountLink />
        <CartLink />
      </div>
      <CategoryNav categories={categories} pages={pages} />
    </header>
  );
}

/**
 * Menu de departamentos. Cada departamento é um link; os que têm subcategorias abrem uma lista
 * ao passar o mouse, ao focar pelo teclado ou tocando na setinha (celular).
 */
function CategoryNav({ categories, pages }: { categories: readonly MenuItem[]; pages: readonly PageLink[] }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const navRef = useRef<HTMLElement>(null);
  const home = STORE.basePath || "/";
  const sub = params.get("sub") ?? "";
  // A lista aberta vale só no endereço em que foi aberta: trocar de página fecha.
  const location = `${pathname}?${params.toString()}`;
  const [opened, setOpened] = useState({ slug: "", at: "" });
  const open = opened.at === location ? opened.slug : "";
  const setOpen = (slug: string) => setOpened({ slug, at: location });

  // Fecha ao clicar fora e com Esc.
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpened({ slug: "", at: "" });
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpened({ slug: "", at: "" });
      (navRef.current?.querySelector(`[data-toggle="${open}"]`) as HTMLElement | null)?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <nav className={s.catNav} aria-label="Categorias" ref={navRef}>
      <ul className={s.catList}>
        <li className={s.catItem}>
          <Link href={home} className={s.catLink} aria-current={pathname === home ? "page" : undefined}>Todos</Link>
        </li>
        {categories.map((category) => {
          const href = `${STORE.basePath}/categoria/${category.slug}`;
          const label = category.short || category.name;
          const here = pathname === href;
          const isOpen = open === category.slug;
          const listId = `submenu-${category.slug}`;
          return (
            <li key={category.slug} className={s.catItem} data-open={isOpen || undefined} data-has-subs={category.subs.length > 0 || undefined}>
              <Link href={href} className={s.catLink} aria-current={here ? "page" : undefined}>
                <CategoryIcon category={category} size={16} />
                {label}
              </Link>
              {category.subs.length > 0 && (
                <>
                  <button
                    type="button"
                    className={s.catToggle}
                    data-toggle={category.slug}
                    aria-expanded={isOpen}
                    aria-controls={listId}
                    aria-label={`Subcategorias de ${category.name}`}
                    onClick={() => setOpen(isOpen ? "" : category.slug)}
                  >
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  <ul id={listId} className={s.catMenu}>
                    <li>
                      <Link href={href} aria-current={here && !sub ? "page" : undefined}>Tudo em {category.name}</Link>
                    </li>
                    {category.subs.map((item) => (
                      <li key={item.slug}>
                        <Link href={`${href}?sub=${item.slug}`} aria-current={here && sub === item.slug ? "page" : undefined}>{item.name}</Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </li>
          );
        })}
        <li className={s.catItem}>
          <Link href="/servicos" className={s.catLink} aria-current={pathname === "/servicos" ? "page" : undefined}>
            <Handshake size={16} aria-hidden="true" />
            Serviços
          </Link>
        </li>
        <li className={s.catItem}>
          <Link href="/locacao" className={s.catLink} aria-current={pathname === "/locacao" ? "page" : undefined}>
            <Drill size={16} aria-hidden="true" />
            Locação
          </Link>
        </li>
        {pages.map((page) => (
          <li key={page.slug} className={s.catItem}>
            <Link href={`/${page.slug}`} className={s.catLink} aria-current={pathname === `/${page.slug}` ? "page" : undefined}>{page.title}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function StoreFooter({ pages }: { pages: readonly PageLink[] }) {
  const place = [STORE.address, STORE.city].filter(Boolean).join(" · ");
  return (
    <footer className={s.footer}>
      <div className={s.footerInner}>
        <div>
          <p className={s.footerName}>{STORE.name}</p>
          <p>{STORE.tagline}</p>
          {place && <p>{place}</p>}
          {STORE.hours && <p>{STORE.hours}</p>}
          <p>WhatsApp {STORE.whatsappLabel}</p>
        </div>
        <div>
          <p className={s.footerNote}>
            Escolha seus produtos, monte seu carrinho e clique em “Fazer Pedido”. <br></br>Nossa equipe cuidará do restante pelo WhatsApp. Boas compras!
          </p>
          <p className={s.footerNote}>
            <Link href="/sobre">Sobre a Total Lar</Link> · <Link href="/servicos">Serviços</Link> · <Link href="/locacao">Locação</Link> ·{" "}
            {pages.map((page) => <Fragment key={page.slug}><Link href={`/${page.slug}`}>{page.title}</Link> · </Fragment>)}
            <Link href="/conta" prefetch={false}>Minha conta</Link> · <Link href="/privacidade">Privacidade</Link> ·{" "}
            <Link href={painelPath} prefetch={false}>Área da loja</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
