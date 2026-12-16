"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { sendLeadNotification } from "@/lib/email/lead-notification";

// Not a generated DB enum -- the `status` column is a plain CHECK
// constraint (see supabase/migrations), so Supabase's type generator can't
// narrow it. This union is hand-kept in sync with that constraint.
export type LeadStatus = "new" | "contacted" | "closed";

export async function updateLeadStatus(id: string, status: LeadStatus) {
  const supabase = await createClient();
  const { error } = await supabase.from("leads").update({ status }).eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/leads");
}

export async function resendLeadEmail(id: string) {
  // Read through the session client first: RLS only lets an authenticated
  // admin see leads, so this is what stops anyone else from triggering mail.
  const supabase = await createClient();
  const { data: lead, error } = await supabase.from("leads").select("*").eq("id", id).single();

  if (error || !lead) {
    throw new Error(error?.message ?? "Lead not found");
  }

  const result = await sendLeadNotification(lead);
  revalidatePath("/admin/leads");
  return result;
}
