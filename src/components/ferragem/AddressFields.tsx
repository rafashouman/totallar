"use client";

import { useEffect } from "react";
import { ADDRESS_MAX } from "./catalog-data";
import { formatCep, type DeliveryQuote } from "./delivery";
import type { AccountAddress } from "./account-hint";
import { QuoteResult, useQuote } from "./DeliveryCheck";
import s from "./ferragem.module.css";

type Errors = Partial<Record<keyof AccountAddress, string>>;

/** Trocar um CEP completo por outro apaga rua, número, bairro e cidade, que eram do anterior. */
export function changeCep<T extends AccountAddress>(address: T, typed: string): T {
  const cep = typed.replace(/\D/g, "").slice(0, 8);
  if (cep === address.cep) return address;
  return address.cep.length === 8 ? { ...address, cep, street: "", number: "", district: "", city: "" } : { ...address, cep };
}

/** CEP com consulta da entrega e preenchimento da rua, do bairro e da cidade. */
export function AddressFields({ prefix, value, onChange, errors = {}, heavy, onQuote }: {
  prefix: string;
  value: AccountAddress;
  onChange: (next: AccountAddress) => void;
  errors?: Errors;
  heavy?: boolean;
  onQuote?: (quote: DeliveryQuote | null) => void;
}) {
  const { quote, loading } = useQuote(value.cep);

  useEffect(() => {
    onQuote?.(quote);
    if (!quote || (quote.status !== "ok" && quote.status !== "fora") || !quote.address) return;
    // Só preenche o que está vazio: o que o cliente digitou fica.
    const next = { ...value };
    let filled = false;
    for (const key of ["street", "district", "city"] as const) {
      if (!next[key].trim() && quote.address[key]) { next[key] = quote.address[key].slice(0, ADDRESS_MAX); filled = true; }
    }
    if (filled) onChange(next);
    // Roda quando a resposta do CEP muda, não a cada letra digitada nos outros campos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote]);

  const field = (key: Exclude<keyof AccountAddress, "cep">, label: string, options: { max?: number; complete?: string; placeholder?: string } = {}) => (
    <div className={s.addressField}>
      <label htmlFor={`${prefix}-${key}`}>{label}</label>
      <input
        id={`${prefix}-${key}`}
        value={value[key]}
        maxLength={options.max ?? ADDRESS_MAX}
        autoComplete={options.complete}
        placeholder={options.placeholder}
        onChange={(event) => onChange({ ...value, [key]: event.target.value })}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `${prefix}-erro-${key}` : undefined}
      />
      {errors[key] && <p id={`${prefix}-erro-${key}`} className={s.fieldError}>{errors[key]}</p>}
    </div>
  );

  return (
    <div className={s.shipTo}>
      <div className={s.addressField}>
        <label htmlFor={`${prefix}-cep`}>CEP</label>
        <input
          id={`${prefix}-cep`}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="72583-200"
          maxLength={9}
          value={formatCep(value.cep)}
          onChange={(event) => onChange(changeCep(value, event.target.value))}
          aria-invalid={Boolean(errors.cep)}
          aria-describedby={`${prefix}-entrega${errors.cep ? ` ${prefix}-erro-cep` : ""}`}
        />
        {errors.cep && <p id={`${prefix}-erro-cep`} className={s.fieldError}>{errors.cep}</p>}
        <div id={`${prefix}-entrega`} aria-live="polite"><QuoteResult quote={quote} loading={loading} heavy={heavy} /></div>
      </div>
      <div className={s.fieldPair}>
        {field("street", "Rua ou quadra", { complete: "address-line1", placeholder: "Ex.: Quadra 203, Conjunto B" })}
        {field("number", "Número", { max: 12, placeholder: "12 ou s/n" })}
      </div>
      <div className={s.fieldPair} data-even="">
        {field("district", "Bairro", { complete: "address-level3" })}
        {field("city", "Cidade", { complete: "address-level2" })}
      </div>
      {field("reference", "Complemento ou referência (opcional)", { placeholder: "Ex.: casa dos fundos, portão verde" })}
    </div>
  );
}
