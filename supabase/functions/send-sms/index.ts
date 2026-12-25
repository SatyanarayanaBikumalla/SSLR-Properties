// Called by Supabase Database Webhooks (insert + update) on owner_contact_requests and location_requests.
import { createClient } from "npm:@supabase/supabase-js@2";
const env = (k: string) => Deno.env.get(k)!;
const intl = (p: string) => { const d = p.replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; };
const sms = async (to: string, template: string, vars: Record<string, string>) => {
  const res = await fetch("https://control.msg91.com/api/v5/flow", {
    method: "POST",
    headers: { authkey: env("MSG91_AUTHKEY"), "content-type": "application/json" },
    body: JSON.stringify({ template_id: template, recipients: [{ mobiles: intl(to), ...vars }] }),
  });
  if (!res.ok) console.error(await res.text());
};

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== env("WEBHOOK_SECRET")) return new Response("Forbidden", { status: 403 });
  const { type, record, old_record } = await req.json();
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: c } = await db.from("profiles").select("full_name, phone").eq("id", record.customer_id).single();
  const { data: p } = await db.from("properties").select("title, owner:profiles!properties_owner_id_fkey(phone)").eq("id", record.property_id).single();
  const title = String(p?.title ?? "").slice(0, 30);
  if (type === "INSERT") {
    await sms(env("ADMIN_MOBILE"), env("TEMPLATE_ADMIN"), { name: c?.full_name ?? "", phone: c?.phone ?? "", title });
  } else if (record.status === "shared" && old_record.status !== "shared") {
    const owner = record.owner_phone || (p?.owner as any)?.phone;
    if (owner && c?.phone) await sms(c.phone, env("TEMPLATE_CUSTOMER"), { phone: owner, title });
  }
  return new Response("ok");
});
