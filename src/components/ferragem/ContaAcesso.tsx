"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheckBig, MapPinCheck, MessageCircle, PackageSearch, RotateCcw, type LucideIcon } from "lucide-react";
import { cadastrarCliente, confirmarEmail, definirNovaSenha, entrarCliente, pedirNovaSenha, type AccountErrors, type AccountResult } from "@/app/actions/conta";
import { ACCOUNT_LIMITS, type AccountAddress } from "./account-hint";
import { AddressFields } from "./AddressFields";
import { STORE, storeWhatsApp } from "./catalog-data";
import { useCart, useHydrated } from "./cart-store";
import s from "./ferragem.module.css";

const OFFLINE: AccountResult = { ok: false, message: "Sem conexão. Confira a internet e tente de novo." };

const BENEFITS: [LucideIcon, string, string][] = [
  [MapPinCheck, "Seu CEP conferido", "Você já sabe se a loja entrega e em quantos dias."],
  [PackageSearch, "Pedido acompanhado", "Da separação à entrega, com o PDF sempre à mão."],
  [RotateCcw, "Compra repetida em um toque", "Acabou o cimento? Peça de novo a mesma lista."],
];

/** Moldura das telas de acesso: o que a conta resolve de um lado, o formulário do outro. */
export function AccessFrame({ kicker, title, children }: { kicker: string; title: string; children: ReactNode }) {
  return (
    <div className={s.access}>
      <aside className={s.accessPitch}>
        <p className={s.accessKicker}>{STORE.name} na sua obra</p>
        <ol>
          {BENEFITS.map(([Icon, name, text], index) => (
            <li key={name} style={{ "--i": index } as React.CSSProperties}>
              <Icon size={26} aria-hidden="true" />
              <div><strong>{name}</strong><span>{text}</span></div>
            </li>
          ))}
        </ol>
      </aside>
      <section className={s.accessForm}>
        <p className={s.kicker}>{kicker}</p>
        <h1 className={s.cartTitle}>{title}</h1>
        {children}
      </section>
    </div>
  );
}

export function TextField({ id, label, error, hint, ...input }: { id: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const described = [error && `${id}-erro`, hint && `${id}-dica`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={s.addressField}>
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={described} {...input} />
      {hint && <p id={`${id}-dica`} className={s.checkoutNote}>{hint}</p>}
      {error && <p id={`${id}-erro`} className={s.fieldError}>{error}</p>}
    </div>
  );
}

/** Roda a ação, guarda os erros e leva o foco ao primeiro campo errado. */
export function useAccountForm(prefix: string) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<AccountErrors>({});
  const [message, setMessage] = useState("");
  async function run(action: () => Promise<AccountResult>): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setErrors({});
    setMessage("");
    const result = await action().catch(() => OFFLINE);
    setBusy(false);
    if (result.ok) return true;
    setErrors(result.errors ?? {});
    setMessage(result.message ?? "");
    const first = Object.keys(result.errors ?? {})[0];
    if (first) (document.getElementById(`${prefix}-${first}`) ?? document.getElementById(`${prefix}-endereco-${first}`))?.focus();
    return false;
  }
  return { busy, errors, message, run };
}

export function EntrarForm({ back }: { back: string }) {
  const router = useRouter();
  const { busy, errors, message, run } = useAccountForm("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run(() => entrarCliente(email, password))) router.replace(back);
  }

  return (
    <AccessFrame kicker="Sua conta" title="Entrar">
      <form className={s.accountForm} onSubmit={submit}>
        <TextField id="entrar-email" label="E-mail" type="email" autoComplete="email" maxLength={ACCOUNT_LIMITS.email} value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} required />
        <TextField id="entrar-password" label="Senha" type="password" autoComplete="current-password" maxLength={ACCOUNT_LIMITS.passwordMax} value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} required />
        {message && <p className={s.fieldError} role="alert">{message}</p>}
        <button type="submit" className={s.primary} disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <p className={s.accessLinks}>
        <Link href="/recuperar-senha">Esqueci a senha</Link>
        <span>Ainda não tem conta? <Link href={back === "/conta" ? "/cadastro" : `/cadastro?volta=${back}`}>Criar agora</Link></span>
      </p>
    </AccessFrame>
  );
}

const NO_ADDRESS: AccountAddress = { cep: "", street: "", number: "", district: "", city: "", reference: "" };

export function CadastroForm({ back }: { back: string }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const saved = useCart().delivery;
  const { busy, errors, message, run } = useAccountForm("cadastro");
  const [typed, setTyped] = useState<{ name?: string; phone?: string; address?: AccountAddress }>({});
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");
  // Quem já preencheu o carrinho ou consultou o CEP no produto não digita de novo.
  const name = typed.name ?? (hydrated ? saved.name : "");
  const phone = typed.phone ?? (hydrated ? saved.phone : "");
  const address = typed.address ?? (hydrated
    ? { cep: saved.cep, street: saved.street, number: saved.number, district: saved.district, city: saved.city, reference: saved.reference }
    : NO_ADDRESS);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run(() => cadastrarCliente({ name, email, phone, password, consent, address, website }))) router.replace(back);
  }

  return (
    <AccessFrame kicker="Sua conta" title="Criar conta">
      <form className={s.accountForm} onSubmit={submit} noValidate>
        <fieldset className={s.accountBlock}>
          <legend>Você</legend>
          <TextField id="cadastro-name" label="Nome completo" autoComplete="name" maxLength={ACCOUNT_LIMITS.name} value={name} onChange={(event) => setTyped({ ...typed, name: event.target.value })} error={errors.name} />
          <div className={s.fieldPair} data-even="">
            <TextField id="cadastro-phone" label="WhatsApp" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(61) 99999-0000" maxLength={ACCOUNT_LIMITS.phone} value={phone} onChange={(event) => setTyped({ ...typed, phone: event.target.value })} error={errors.phone} />
            <TextField id="cadastro-email" label="E-mail" type="email" autoComplete="email" maxLength={ACCOUNT_LIMITS.email} value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} />
          </div>
          <TextField id="cadastro-password" label="Senha" type="password" autoComplete="new-password" maxLength={ACCOUNT_LIMITS.passwordMax} value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} hint={`Pelo menos ${ACCOUNT_LIMITS.passwordMin} caracteres.`} />
        </fieldset>
        <fieldset className={s.accountBlock}>
          <legend>Onde você recebe <small>(o CEP é obrigatório; o resto dá para preencher depois)</small></legend>
          <AddressFields prefix="cadastro-endereco" value={address} errors={{ cep: errors.cep }} onChange={(next) => setTyped((now) => ({ ...now, address: next }))} />
        </fieldset>
        <div className={s.trap} aria-hidden="true">
          <label htmlFor="cadastro-site">Deixe em branco</label>
          <input id="cadastro-site" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </div>
        <div>
          <label className={s.consent}>
            <input id="cadastro-consent" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "cadastro-consent-erro" : undefined} />
            <span>Li a <Link href="/privacidade" target="_blank">política de privacidade</Link> e aceito que a loja use meus dados para atender meus pedidos.</span>
          </label>
          {errors.consent && <p id="cadastro-consent-erro" className={s.fieldError}>{errors.consent}</p>}
        </div>
        {message && <p className={s.fieldError} role="alert">{message}</p>}
        <button type="submit" className={s.primary} disabled={busy}>{busy ? "Criando conta…" : "Criar minha conta"}</button>
      </form>
      <p className={s.accessLinks}><span>Já tem conta? <Link href={back === "/conta" ? "/entrar" : `/entrar?volta=${back}`}>Entrar</Link></span></p>
    </AccessFrame>
  );
}

export function RecuperarForm() {
  const { busy, errors, message, run } = useAccountForm("recuperar");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run(() => pedirNovaSenha(email))) setSent(true);
  }

  return (
    <AccessFrame kicker="Sua conta" title="Recuperar senha">
      {sent ? (
        <p className={s.accessDone} role="status"><CircleCheckBig size={24} aria-hidden="true" />Se houver uma conta com {email}, o link chega em alguns minutos. Ele vale por 30 minutos. Confira também o spam.</p>
      ) : message === "sem-email" ? (
        <div className={s.accountForm} role="status">
          <p>A recuperação por e-mail ainda não está ligada. A loja ajuda você pelo WhatsApp.</p>
          <a className={s.ask} href={storeWhatsApp("Olá! Preciso recuperar a senha da minha conta no site.")} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} aria-hidden="true" />Falar com a loja<span className={s.srOnly}> (abre em nova aba)</span>
          </a>
        </div>
      ) : (
        <form className={s.accountForm} onSubmit={submit}>
          <TextField id="recuperar-email" label="E-mail da conta" type="email" autoComplete="email" maxLength={ACCOUNT_LIMITS.email} value={email} onChange={(event) => setEmail(event.target.value)} error={errors.email} required />
          {message && <p className={s.fieldError} role="alert">{message}</p>}
          <button type="submit" className={s.primary} disabled={busy}>{busy ? "Enviando…" : "Enviar link"}</button>
        </form>
      )}
      <p className={s.accessLinks}><Link href="/entrar">Voltar para entrar</Link></p>
    </AccessFrame>
  );
}

export function RedefinirForm() {
  const router = useRouter();
  const { busy, errors, message, run } = useAccountForm("redefinir");
  const [password, setPassword] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    if (await run(() => definirNovaSenha(token, password))) router.replace("/conta");
  }

  return (
    <AccessFrame kicker="Sua conta" title="Nova senha">
      <form className={s.accountForm} onSubmit={submit}>
        <TextField id="redefinir-password" label="Nova senha" type="password" autoComplete="new-password" maxLength={ACCOUNT_LIMITS.passwordMax} value={password} onChange={(event) => setPassword(event.target.value)} error={errors.password} hint={`Pelo menos ${ACCOUNT_LIMITS.passwordMin} caracteres. Os outros aparelhos serão desconectados.`} required />
        {message && <p className={s.fieldError} role="alert">{message}</p>}
        <button type="submit" className={s.primary} disabled={busy}>{busy ? "Salvando…" : "Salvar e entrar"}</button>
      </form>
      <p className={s.accessLinks}><Link href="/recuperar-senha">Pedir outro link</Link></p>
    </AccessFrame>
  );
}

/** Página aberta pelo link do e-mail. O token vem depois do #, fora dos registros do servidor. */
export function ConfirmarEmail() {
  const [state, setState] = useState<{ status: "conferindo" | "ok" | "erro"; message?: string }>({ status: "conferindo" });

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    let alive = true;
    confirmarEmail(token)
      .then((result) => { if (alive) setState(result.ok ? { status: "ok" } : { status: "erro", message: result.message }); })
      .catch(() => { if (alive) setState({ status: "erro", message: "Sem conexão. Recarregue a página para tentar de novo." }); });
    return () => { alive = false; };
  }, []);

  return (
    <AccessFrame kicker="Sua conta" title={state.status === "ok" ? "E-mail confirmado" : "Confirmar e-mail"}>
      <div role="status" aria-live="polite">
        {state.status === "conferindo" && <p>Conferindo o link…</p>}
        {state.status === "ok" && <p>Pronto! Sua conta está liberada para enviar pedidos.</p>}
        {state.status === "erro" && <p className={s.fieldError}>{state.message}</p>}
      </div>
      <p className={s.accessLinks}>
        {state.status === "ok"
          ? <Link href={STORE.basePath || "/"}>Ver o catálogo</Link>
          : <Link href="/conta">Ir para Minha conta</Link>}
      </p>
    </AccessFrame>
  );
}
