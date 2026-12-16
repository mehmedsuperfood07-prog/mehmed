"use client";

import { useState, useTransition } from "react";
import { resendLeadEmail } from "./actions";

const BADGES: Record<string, { label: string; className: string }> = {
  sent: { label: "Sent", className: "bg-primary/10 text-primary" },
  failed: { label: "Failed", className: "bg-red/10 text-red" },
  skipped: { label: "Not sent", className: "bg-red/10 text-red" },
};

export function LeadEmailStatus({
  id,
  status,
  error,
}: {
  id: string;
  status: string | null;
  error: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const badge = status ? BADGES[status] : null;

  return (
    <div className="space-y-1">
      <span
        title={error ?? undefined}
        className={`inline-block rounded-full px-2 py-0.5 text-xs ${badge?.className ?? "bg-black/5 text-ink/50"}`}
      >
        {badge?.label ?? "Unknown"}
      </span>
      {status !== "sent" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            setActionError(null);
            startTransition(async () => {
              try {
                await resendLeadEmail(id);
              } catch (err) {
                setActionError(err instanceof Error ? err.message : "Could not send");
              }
            });
          }}
          className="block text-xs text-primary underline disabled:opacity-60"
        >
          {isPending ? "Sending…" : status ? "Resend email" : "Send email"}
        </button>
      )}
      {error && status !== "sent" && <p className="max-w-[12rem] text-xs text-red">{error}</p>}
      {actionError && <p className="max-w-[12rem] text-xs text-red">{actionError}</p>}
    </div>
  );
}
