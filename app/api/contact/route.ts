import { NextResponse } from "next/server";
import { createTransport } from "nodemailer";

export const runtime = "nodejs";
const MAX_BYTES = 16_384;
const WINDOW_MS = 15 * 60_000;
const attempts = new Map<string, { count: number; expires: number }>();
const topics = new Set(["Website development", "AI agents & automation", "Full-stack application", "Career opportunity", "Something else"]);
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const reply = (message: string, status: number) => NextResponse.json({ message }, { status });
const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Invalid body");
  const decoder = new TextDecoder();
  let size = 0, body = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error("Too large");
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) return reply("Invalid request format.", 415);
  if (Number(request.headers.get("content-length") || 0) > MAX_BYTES) return reply("Message is too large.", 413);
  let raw: Record<string, unknown>;
  try {
    const data: unknown = await readBody(request);
    if (!data || typeof data !== "object" || Array.isArray(data)) return reply("Invalid form data.", 400);
    raw = data as Record<string, unknown>;
  } catch (error) { return reply("Invalid or oversized message.", error instanceof Error && error.message === "Too large" ? 413 : 400); }
  const name = clean(raw.name), email = clean(raw.email), company = clean(raw.company), subject = clean(raw.subject), message = clean(raw.message);
  if (clean(raw.website)) return reply("Unable to submit this message.", 400);
  if (!name || name.length > 100 || /[\r\n]/.test(name) || email.length > 254 || !emailPattern.test(email) || company.length > 100 || !topics.has(subject) || message.length < 10 || message.length > 3000) {
    return reply("Please enter a valid name, email, topic and message (10–3000 characters).", 400);
  }

  const host = process.env.SMTP_HOST, user = process.env.SMTP_USER, pass = process.env.SMTP_PASS;
  const to = process.env.CONTACT_TO, from = process.env.SMTP_FROM || user;
  const port = Number(process.env.SMTP_PORT || 465);
  if (!host || !user || !pass || !to || !from || ![465, 587].includes(port)) {
    const missing = [
      !host && "SMTP_HOST", !user && "SMTP_USER", !pass && "SMTP_PASS",
      !to && "CONTACT_TO", !from && "SMTP_FROM", ![465, 587].includes(port) && "SMTP_PORT",
    ].filter(Boolean);
    console.error("Portfolio contact: missing or invalid SMTP configuration:", missing.join(", "));
    return reply("Email delivery is not configured yet. Please contact me on LinkedIn.", 503);
  }

  // Basic per-process throttling. In a multi-instance deployment, use an upstream/shared limiter.
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.expires <= now) attempts.delete(key);
  const ip = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || request.headers.get("x-real-ip") || "unknown";
  const entry = attempts.get(ip) ?? { count: 0, expires: now + WINDOW_MS };
  const global = attempts.get("__all") ?? { count: 0, expires: now + WINDOW_MS };
  if (entry.count >= 5 || global.count >= 30 || attempts.size > 1000) return reply("Too many messages. Please try again later.", 429);
  entry.count++; global.count++; attempts.set(ip, entry); attempts.set("__all", global);

  const transporter = createTransport({ host, port, secure: port === 465, requireTLS: port === 587, auth: { user, pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
  try {
    const result = await transporter.sendMail({
      from, to, replyTo: email,
      subject: `Portfolio inquiry: ${subject}`,
      text: `Name: ${name}\nEmail: ${email}\nCompany: ${company || "Not provided"}\nTopic: ${subject}\n\n${message}`,
    });
    if (result.rejected?.length || !result.accepted?.length) throw new Error("Recipient rejected");
    return reply("Message sent.", 200);
  } catch (error) {
    // Log only diagnostic fields, never credentials, message content or raw SMTP responses.
    const diagnostic = error as { code?: unknown; responseCode?: unknown };
    console.error("Portfolio contact: SMTP delivery failed.", {
      code: typeof diagnostic?.code === "string" && /^[A-Z0-9_]{1,40}$/.test(diagnostic.code) ? diagnostic.code : "UNKNOWN",
      responseCode: typeof diagnostic?.responseCode === "number" ? diagnostic.responseCode : undefined,
    });
    return reply("Message could not be sent right now. Please try again or contact me on LinkedIn.", 502);
  } finally { transporter.close(); }
}
