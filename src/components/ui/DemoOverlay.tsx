import s from "./DemoOverlay.module.css";

export const DEMO_NOTICE_TEXT =
  "ESTAMOS EM MODO DE DEMONSTRAÇÃO, EM BREVE ESTE SITE ESTARÁ ATIVO";

export default function DemoOverlay() {
  return (
    <aside className={s.overlay} aria-label="Aviso de modo de demonstração">
      <div className={s.watermark} aria-hidden="true">
        MODO DE DEMONSTRAÇÃO
      </div>
      <div className={s.banner}>
        <span className={s.dot} aria-hidden="true" />
        <span>{DEMO_NOTICE_TEXT}</span>
      </div>
    </aside>
  );
}
