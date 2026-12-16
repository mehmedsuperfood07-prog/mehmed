-- Per-lead record of the notification email, so a lead whose email never
-- went out is visible in /admin/leads instead of failing silently.
-- NULL email_status means the send hasn't finished (or never ran).
alter table leads add column email_status text
  check (email_status in ('sent', 'failed', 'skipped'));
alter table leads add column email_error text;
alter table leads add column emailed_at timestamptz;
