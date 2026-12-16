import "server-only";
import nodemailer from "nodemailer";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";

type Lead = Database["public"]["Tables"]["leads"]["Row"];

const TYPE_LABELS: Record<string, string> = {
  general: "General inquiry",
  quote: "Bulk quote request",
  distributor: "Distributor inquiry",
  ration_pack: "Ration pack request",
};

const DETAIL_LABELS: Record<string, string> = {
  packs_per_month: "Packs per month",
  frequency: "Frequency",
  delivery_location: "Delivery location",
};

function detailLines(details: Lead["details"]) {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  return Object.entries(details).map(([key, value]) => `${DETAIL_LABELS[key] ?? key}: ${String(value)}`);
}

const MAX_ATTEMPTS = 3;

type SendResult = { status: "sent" | "failed" | "skipped"; error?: string };

// Sends through the business mailbox's SMTP (Hostinger by default), retrying
// transient failures, and records the outcome on the lead row so a lead whose
// email never went out shows up in /admin/leads instead of vanishing silently.
// Never throws: the lead is already saved, so a mail failure must not surface
// to the visitor.
export async function sendLeadNotification(lead: Lead): Promise<SendResult> {
  const supabase = createAdminClient();
  const result = await deliver(lead, supabase);

  if (result.status === "failed") {
    console.error(`[lead-notification] lead ${lead.id}: ${result.error}`);
  }

  const { error } = await supabase
    .from("leads")
    .update({
      email_status: result.status,
      email_error: result.error ?? null,
      emailed_at: result.status === "sent" ? new Date().toISOString() : null,
    })
    .eq("id", lead.id);
  if (error) console.error(`[lead-notification] lead ${lead.id}: could not record status: ${error.message}`);

  return result;
}

async function deliver(lead: Lead, supabase: ReturnType<typeof createAdminClient>): Promise<SendResult> {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  if (!user || !pass) return { status: "skipped", error: "SMTP_USER / SMTP_PASSWORD not set" };

  const { data: settings } = await supabase
    .from("site_settings")
    .select("email")
    .eq("id", 1)
    .maybeSingle();

  const to = process.env.LEAD_NOTIFY_TO || settings?.email || user;
  const port = Number(process.env.SMTP_PORT ?? 465);

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST ?? "smtp.hostinger.com",
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });

  const typeLabel = TYPE_LABELS[lead.type] ?? lead.type;

  let lastError = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await transporter.sendMail({
        from: `"Mehmed Super Foods Website" <${user}>`,
        to,
        replyTo: lead.email || undefined,
        subject: `${typeLabel} from ${lead.name}${lead.business_name ? ` (${lead.business_name})` : ""}`,
        text: [
          `Type: ${typeLabel}`,
          `Name: ${lead.name}`,
          lead.business_name && `Business: ${lead.business_name}`,
          lead.phone && `Phone: ${lead.phone}`,
          lead.email && `Email: ${lead.email}`,
          lead.city && `City: ${lead.city}`,
          lead.business_type && `Business type: ${lead.business_type}`,
          ...detailLines(lead.details),
          lead.products_interested.length > 0 && `Products: ${lead.products_interested.join(", ")}`,
          lead.message && `Message: ${lead.message}`,
          "",
          "View and manage this lead in the dashboard: https://www.mehmedsuperfood.pk/admin/leads",
        ]
          .filter(Boolean)
          .join("\n"),
      });
      return { status: "sent" };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      // A rejected login won't succeed on retry; only transient errors are worth waiting for.
      if (/auth|535|534|credentials/i.test(lastError) || attempt === MAX_ATTEMPTS) break;
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
    }
  }

  return { status: "failed", error: lastError.slice(0, 500) };
}
