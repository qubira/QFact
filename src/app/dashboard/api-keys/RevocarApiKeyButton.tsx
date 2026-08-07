"use client";

import { revocarApiKeyAction } from "./actions";

export function RevocarApiKeyButton({ id }: { id: string }) {
  const accionConId = revocarApiKeyAction.bind(null, id);

  return (
    <form action={accionConId}>
      <button type="submit" className="text-xs text-red-600 underline hover:text-red-800">
        Revocar
      </button>
    </form>
  );
}
