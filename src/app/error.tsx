"use client";

import { ReloadOnError } from "@/components/ui/ReloadOnError";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <ReloadOnError error={error} retry={retry} />;
}
