/**
 * Built-in email templates: the defaults seeded into `email_templates`, and the fallback
 * when a template in the database is missing or broken. Keep in step with the migration.
 */
export const DEFAULT_TEMPLATES: Record<string, { subject: string; body: string }> = {
  welcome: {
    subject: "Welcome to huco, {{first_name}}",
    body: "Hi {{first_name}},\n\nYou're on huco. Small events, the same faces, real friends.\n\nSee what's on: {{events_url}}",
  },
  request_received: {
    subject: "Request sent: {{event_title}}",
    body: "Hi {{first_name}},\n\nYour request to join {{event_title}} on {{event_date}} is with {{host_name}}. We'll email you when {{host_name}} decides.\n\n{{event_url}}",
  },
  new_request: {
    subject: "New request for {{event_title}}",
    body: "Hi {{host_name}},\n\n{{guest_name}} wants to join {{event_title}}.\n\nSee their answer and profile, then approve or decline: {{manage_url}}",
  },
  approved_pay: {
    subject: "You're approved: pay to lock your seat at {{event_title}}",
    body: "Hi {{first_name}},\n\n{{host_name}} approved your request for {{event_title}} on {{event_date}}.\n\nPay {{price}} to lock your seat: {{event_url}}\n\nPay within 24 hours or {{host_name}} may release your seat.",
  },
  payment_submitted: {
    subject: "Payment to check: {{guest_name}}, {{event_title}}",
    body: "Hi {{host_name}},\n\n{{guest_name}} sent payment for {{event_title}}.{{payment_line}}\n\nCheck your UPI app, then confirm: {{manage_url}}",
  },
  you_are_in: {
    subject: "You're in: {{event_title}}",
    body: "Hi {{first_name}},\n\n{{host_name}} let you in to {{event_title}}.\n\nWhen: {{event_date}}\nWhere: {{venue_name}}, {{address}}\n\nWhat to expect: {{what_to_expect}}\n\nSee who's going: {{event_url}}",
  },
  declined: {
    subject: "About {{event_title}}",
    body: "Hi {{first_name}},\n\n{{host_name}} couldn't fit you in to {{event_title}} this time. Thank you for asking; we hope to see you at the next one.\n\nSee what else is on: {{events_url}}",
  },
  seat_released: {
    subject: "Your seat at {{event_title}}",
    body: "Hi {{first_name}},\n\n{{host_name}} released your seat at {{event_title}}. If you think this is a mistake, reply to this email.\n\nSee what else is on: {{events_url}}",
  },
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const fill = (template: string, vars: Record<string, string>, transform: (v: string) => string) =>
  template.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (_, key: string) => transform(vars[key] ?? ""));

/** Renders a template: subject (one line), plain text, and HTML with escaped values and links. */
export function renderEmail(t: { subject: string; body: string }, vars: Record<string, string>) {
  const subject = fill(t.subject, vars, (v) => v.replace(/[\r\n]+/g, " ")).replace(/[\r\n]+/g, " ").trim();
  const text = fill(t.body, vars, (v) => v);
  const html = fill(escapeHtml(t.body), vars, escapeHtml)
    .split(/\n{2,}/)
    .map((para) => `<p style="margin:0 0 16px">${para.replace(/\n/g, "<br>").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#3B2A86">$1</a>')}</p>`)
    .join("");
  return {
    subject,
    text,
    html: `<!doctype html><html><body style="margin:0;padding:24px;background:#F6F1FF;color:#160F2B;font-family:system-ui,-apple-system,sans-serif;font-size:16px;line-height:1.5">${html}<p style="margin:24px 0 0;color:#3B2A86;font-weight:700">huco</p></body></html>`,
  };
}

/** A template is usable when it has a subject and a body and no unclosed placeholder. */
export function isUsable(t: { subject?: string | null; body?: string | null } | null): t is { subject: string; body: string } {
  if (!t?.subject || !t.body) return false;
  const opens = (s: string) => (s.match(/\{\{/g) ?? []).length === (s.match(/\}\}/g) ?? []).length;
  return opens(t.subject) && opens(t.body);
}
