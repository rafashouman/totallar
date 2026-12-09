"use client";

import { ReloadOnError } from "@/components/ui/ReloadOnError";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <body>
        <ReloadOnError error={error} retry={retry} />
      </body>
    </html>
  );
}
