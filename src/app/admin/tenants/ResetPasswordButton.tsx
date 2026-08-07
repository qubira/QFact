"use client";

import { useActionState } from "react";
import { resetearPasswordAction, type ResetPasswordState } from "./actions";

const initialState: ResetPasswordState = {};

export function ResetPasswordButton({ userId, tenantId }: { userId: string; tenantId: string }) {
  const [state, formAction, pending] = useActionState(
    resetearPasswordAction.bind(null, userId, tenantId),
    initialState,
  );

  return (
    <div className="inline-block">
      <form action={formAction} className="inline">
        <button type="submit" disabled={pending} className="text-xs text-gray-500 underline hover:text-gray-900">
          {pending ? "..." : "Resetear contraseña"}
        </button>
      </form>
      {state.passwordTemporal && (
        <div className="mt-1 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs">
          <p className="font-medium text-amber-900">Nueva contraseña temporal — pásala ahora:</p>
          <code className="mt-1 block break-all rounded bg-white px-2 py-1 text-xs text-gray-900">
            {state.passwordTemporal}
          </code>
        </div>
      )}
      {state.error && <p className="mt-1 text-xs text-red-600">{state.error}</p>}
    </div>
  );
}
