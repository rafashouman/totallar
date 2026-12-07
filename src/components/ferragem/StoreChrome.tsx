"use client";

import { useEffect, useSyncExternalStore, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Clock, Hammer, MapPin, MessageCircle, Moon, Search, ShoppingCart, Sun, UserRound, X, type LucideIcon } from "lucide-react";
import { STORE, cartPath, painelPath, storeWhatsApp, type Category } from "./catalog-data";
import { accountHint } from "./account-hint";
import { useCart } from "./cart-store";
import { setTheme, useTheme } from "./theme-store";
import { SEARCH_PARAM, setSearch, syncFiltersFromUrl, useSearch } from "./search-store";
import { ICONS } from "./ProductArt";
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

/** `categories`: só os departamentos, na ordem do painel. */
export function StoreHeader({ categories }: { categories: readonly Category[] }) {
  return (
    <header className={s.header}>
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
      <CategoryNav categories={categories} />
    </header>
  );
}

function CategoryNav({ categories }: { categories: readonly Category[] }) {
  const pathname = usePathname();
  const items: { href: string; label: string; icon: LucideIcon | null }[] = [
    { href: STORE.basePath || "/", label: "Todos", icon: null },
    ...categories.map((category) => ({ href: `${STORE.basePath}/categoria/${category.slug}`, label: category.short || category.name, icon: ICONS[category.icon] ?? null })),
  ];
  return (
    <nav className={s.catNav} aria-label="Categorias">
      <ul className={s.catList}>
        {items.map(({ href, label, icon: Icon }) => {
          const current = pathname === href;
          return (
            <li key={href}>
              <Link href={href} className={s.catLink} aria-current={current ? "page" : undefined}>
                {Icon && <Icon size={16} aria-hidden="true" />}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function StoreFooter() {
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
            Monte o carrinho e envie o pedido pelo WhatsApp: a loja confirma preço, estoque e entrega.
          </p>
          <p className={s.footerNote}>
            <Link href="/conta" prefetch={false}>Minha conta</Link> · <Link href="/privacidade">Privacidade</Link> ·{" "}
            <Link href={painelPath} prefetch={false}>Área da loja</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
