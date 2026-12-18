import { Fragment } from "react";
import Link from "next/link";
import { parseBody, type Inline } from "./page-model";
import s from "./ferragem.module.css";
import v from "./servicos.module.css";

function Text({ parts }: { parts: Inline[] }) {
  return parts.map(({ text, bold, href }, index) => {
    if (href?.startsWith("/")) return <Link key={index} href={href}>{text}</Link>;
    if (href) return <a key={index} href={href} target="_blank" rel="noopener noreferrer">{text}<span className={s.srOnly}> (abre em nova aba)</span></a>;
    return bold ? <strong key={index}>{text}</strong> : <Fragment key={index}>{text}</Fragment>;
  });
}

/** Texto de uma página criada no painel. Nunca interpreta HTML. Também é a prévia do formulário. */
export function PageBody({ body }: { body: string }) {
  return (
    <div className={`${s.prose} ${v.pageBody}`}>
      {parseBody(body).map((block, index) => {
        if ("items" in block) {
          const List = block.type;
          return <List key={index}>{block.items.map((item, at) => <li key={at}><Text parts={item} /></li>)}</List>;
        }
        const Tag = block.type;
        return <Tag key={index}>{block.lines.map((parts, at) => <Fragment key={at}>{at > 0 && <br />}<Text parts={parts} /></Fragment>)}</Tag>;
      })}
    </div>
  );
}
