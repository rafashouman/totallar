"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Link2, LogOut, MailWarning, RotateCcw } from "lucide-react";
import { carregarConta, excluirConta, reenviarConfirmacao, sairCliente, salvarConta, trocarSenha } from "@/app/actions/conta";
import { ACCOUNT_LIMITS, type Account } from "./account-hint";
import { AddressFields } from "./AddressFields";
import { STORE, cartPath, money, planText } from "./catalog-data";
import { addToCart } from "./cart-store";
import { TextField, useAccountForm } from "./ContaAcesso";
import type { CustomerOrder } from "./order-model";
import { isOpen, statusLabel, type OrderStatus } from "./order-status";
import s from "./ferragem.module.css";

const STEPS: OrderStatus[] = ["novo", "andamento", "pronto", "entregue"];
const day = (time: number) => new Date(time).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "long", year: "numeric" });

/** Em que ponto o pedido está. Pendência conta como "em andamento": a loja chama o cliente. */
function Progress({ order }: { order: CustomerOrder }) {
  if (order.status === "cancelado") return <p className={s.orderState} data-status="cancelado">Cancelado</p>;
  const at = STEPS.indexOf(order.status === "pendencia" ? "andamento" : order.status);
  return (
    <ol className={s.orderSteps} aria-label={`Situação: ${statusLabel(order.status, order.mode)}`}>
      {STEPS.map((step, index) => (
        <li key={step} data-done={index <= at || undefined} aria-current={index === at ? "step" : undefined}>
          {step === "novo" ? "Recebido" : index === at && order.status === "pendencia" ? "Com pendência" : statusLabel(step, order.mode)}
        </li>
      ))}
    </ol>
  );
}

/** Aviso de e-mail sem confirmação, com botão para mandar outro link. */
function VerifyNotice({ email }: { email: string }) {
  const [state, setState] = useState<{ busy: boolean; text: string }>({ busy: false, text: "" });

  async function resend() {
    setState({ busy: true, text: "" });
    try {
      const result = await reenviarConfirmacao();
      setState({ busy: false, text: result.ok ? `Enviamos um novo link para ${email}. Confira também a caixa de spam.` : result.message ?? "Não foi possível enviar agora." });
    } catch {
      setState({ busy: false, text: "Sem conexão. Tente de novo." });
    }
  }

  return (
    <div className={s.verifyNotice} role="region" aria-label="Confirmação de e-mail">
      <MailWarning size={22} aria-hidden="true" />
      <div>
        <p><strong>Confirme seu e-mail para enviar pedidos.</strong> Mandamos um link para {email}.</p>
        <p aria-live="polite">{state.text}</p>
      </div>
      <button type="button" className={s.ask} onClick={resend} disabled={state.busy}>{state.busy ? "Enviando…" : "Reenviar link"}</button>
    </div>
  );
}

export function ContaView() {
  const router = useRouter();
  const [data, setData] = useState<{ account: Account; orders: CustomerOrder[] } | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const result = await carregarConta();
      if (!result) { router.replace("/entrar"); return; }
      setData(result);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [router]);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function leave() {
    await sairCliente().catch(() => {});
    router.replace("/entrar");
  }

  function buyAgain(order: CustomerOrder) {
    order.items.forEach((item) => { if (item.slug) addToCart(item.slug, item.qty, undefined, item.option); });
    router.push(cartPath);
  }

  if (!data) {
    return (
      <div className={s.cartEmpty}>
        <h1 className={s.cartTitle}>Minha conta</h1>
        {failed ? (
          <>
            <p role="alert">Não conseguimos abrir sua conta agora.</p>
            <button type="button" className={s.primary} onClick={load}>Tentar de novo</button>
          </>
        ) : <p>Abrindo sua conta…</p>}
      </div>
    );
  }

  const { account, orders } = data;
  const open = orders.filter((order) => isOpen(order.status));

  return (
    <>
      <div className={s.accountHead}>
        <div>
          <p className={s.kicker}>Minha conta</p>
          <h1 className={s.cartTitle}>Olá, {account.name.split(" ")[0]}</h1>
        </div>
        <button type="button" className={s.ask} onClick={leave}><LogOut size={18} aria-hidden="true" />Sair</button>
      </div>
      {account.emailPending && <VerifyNotice email={account.email} />}

      <div className={s.account}>
        <section aria-labelledby="meus-pedidos">
          <h2 id="meus-pedidos" className={s.accountTitle}>Meus pedidos{open.length ? ` · ${open.length} em aberto` : ""}</h2>
          {orders.length === 0 && (
            <div className={s.empty}>
              <p>Você ainda não fez pedidos com esta conta.</p>
              <Link href={STORE.basePath || "/"}>Ver o catálogo</Link>
            </div>
          )}
          <ul className={s.orderList}>
            {orders.map((order) => (
              <li key={order.code} data-open={isOpen(order.status) || undefined}>
                <div className={s.orderHead}>
                  <h3>{order.code}</h3>
                  <span>{day(order.createdAt)}</span>
                  <strong>{money(order.payment?.amount ?? order.cashTotal)}</strong>
                </div>
                <Progress order={order} />
                <p>{order.items.map((item) => `${item.qty}x ${item.name}`).join(", ")}</p>
                {isOpen(order.status) && order.mode === "entrega" && order.eta && <p>Prazo estimado: <strong>{order.eta}</strong></p>}
                {isOpen(order.status) && order.pay && order.pay.choice !== "avista" && (
                  <div className={s.orderPay}>
                    <p>{planText(order.pay, order, order.mode)}</p>
                    {order.pay.choice === "link" && (order.payLink
                      ? <a className={s.primary} href={order.payLink.url} target="_blank" rel="noopener noreferrer"><Link2 size={18} aria-hidden="true" />Pagar pelo link<span className={s.srOnly}> o pedido {order.code} (abre em nova aba)</span></a>
                      : <p>A loja envia o link depois de confirmar o pedido.</p>)}
                  </div>
                )}
                <div className={s.orderActions}>
                  <a className={s.ask} href={`/conta/pedido/${order.code}/pdf`} target="_blank" rel="noopener noreferrer"><Download size={18} aria-hidden="true" />PDF<span className={s.srOnly}> do pedido {order.code} (abre em nova aba)</span></a>
                  <button type="button" className={s.ask} onClick={() => buyAgain(order)}><RotateCcw size={18} aria-hidden="true" />Comprar de novo<span className={s.srOnly}> o pedido {order.code}</span></button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className={s.accountSide}>
          <ProfileForm account={account} onSaved={load} />
          <PasswordForm />
          <DeleteForm />
        </div>
      </div>
    </>
  );
}

function ProfileForm({ account, onSaved }: { account: Account; onSaved: () => void }) {
  const { busy, errors, message, run } = useAccountForm("conta");
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(account.phone);
  const [address, setAddress] = useState(account.address);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    if (await run(() => salvarConta({ name, phone, address }))) { setSaved(true); onSaved(); }
  }

  return (
    <form className={s.accountForm} onSubmit={submit} noValidate>
      <h2 className={s.accountTitle}>Meus dados e endereço</h2>
      <p className={s.checkoutNote}>E-mail da conta: <strong>{account.email}</strong></p>
      <TextField id="conta-name" label="Nome" autoComplete="name" maxLength={ACCOUNT_LIMITS.name} value={name} onChange={(event) => setName(event.target.value)} error={errors.name} />
      <TextField id="conta-phone" label="WhatsApp" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={ACCOUNT_LIMITS.phone} value={phone} onChange={(event) => setPhone(event.target.value)} error={errors.phone} />
      <AddressFields prefix="conta-endereco" value={address} onChange={setAddress} />
      {message && <p className={s.fieldError} role="alert">{message}</p>}
      <button type="submit" className={s.primary} disabled={busy}>{busy ? "Salvando…" : "Salvar"}</button>
      <p role="status" className={s.savedNote}>{saved ? "Dados salvos." : ""}</p>
    </form>
  );
}

function PasswordForm() {
  const { busy, errors, message, run } = useAccountForm("senha");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    if (await run(() => trocarSenha(current, next))) { setSaved(true); setCurrent(""); setNext(""); }
  }

  return (
    <details className={s.accountMore}>
      <summary>Trocar senha</summary>
      <form className={s.accountForm} onSubmit={submit}>
        <TextField id="senha-current" label="Senha atual" type="password" autoComplete="current-password" maxLength={ACCOUNT_LIMITS.passwordMax} value={current} onChange={(event) => setCurrent(event.target.value)} error={errors.current} required />
        <TextField id="senha-password" label="Nova senha" type="password" autoComplete="new-password" maxLength={ACCOUNT_LIMITS.passwordMax} value={next} onChange={(event) => setNext(event.target.value)} error={errors.password} hint={`Pelo menos ${ACCOUNT_LIMITS.passwordMin} caracteres.`} required />
        {message && <p className={s.fieldError} role="alert">{message}</p>}
        <button type="submit" className={s.primary} disabled={busy}>{busy ? "Trocando…" : "Trocar senha"}</button>
        <p role="status" className={s.savedNote}>{saved ? "Senha trocada. Os outros aparelhos foram desconectados." : ""}</p>
      </form>
    </details>
  );
}

function DeleteForm() {
  const router = useRouter();
  const { busy, errors, message, run } = useAccountForm("excluir");
  const [password, setPassword] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!window.confirm("Excluir sua conta? Não dá para desfazer.")) return;
    if (await run(() => excluirConta(password))) router.replace("/");
  }

  return (
    <details className={s.accountMore}>
      <summary>Excluir minha conta</summary>
      <form className={s.accountForm} onSubmit={submit}>
        <p className={s.checkoutNote}>Seus dados de acesso e endereço são apagados. Pedidos já feitos ficam com a loja pelo prazo da <Link href="/privacidade">política de privacidade</Link>.</p>
        <TextField id="excluir-current" label="Confirme sua senha" type="password" autoComplete="current-password" maxLength={ACCOUNT_LIMITS.passwordMax} value={password} onChange={(event) => setPassword(event.target.value)} error={errors.current} required />
        {message && <p className={s.fieldError} role="alert">{message}</p>}
        <button type="submit" className={s.deleteButton} disabled={busy}>{busy ? "Excluindo…" : "Excluir conta"}</button>
      </form>
    </details>
  );
}
