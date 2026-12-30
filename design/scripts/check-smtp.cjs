const { loadEnvConfig } = require("@next/env");
const { createTransport } = require("nodemailer");

// Load the same server-only environment as a production Next.js app.
loadEnvConfig(process.cwd(), false);
const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, CONTACT_TO: to, SMTP_FROM: sender } = process.env;
const port = Number(process.env.SMTP_PORT || 465);
const missing = [
  !host && "SMTP_HOST", !user && "SMTP_USER", !pass && "SMTP_PASS",
  !to && "CONTACT_TO", !(sender || user) && "SMTP_FROM", ![465, 587].includes(port) && "SMTP_PORT",
].filter(Boolean);
if (missing.length) {
  console.error("SMTP configuration missing or invalid:", missing.join(", "));
  process.exitCode = 1;
} else {
  const transport = createTransport({
    host, port, secure: port === 465, requireTLS: port === 587,
    auth: { user, pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  (async () => {
    try {
      await transport.verify();
      console.log("SMTP connection and authentication successful. No email was sent.");
    } catch (error) {
      const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,40}$/.test(error.code) ? error.code : "UNKNOWN";
      const responseCode = typeof error?.responseCode === "number" ? error.responseCode : undefined;
      console.error("SMTP verification failed.", { code, responseCode });
      if (code === "EAUTH") console.error("Check the full mailbox address and mailbox password.");
      if (["ETIMEDOUT", "ECONNECTION", "ESOCKET", "EDNS"].includes(code)) console.error("Check connectivity and TLS; Hostinger supports port 465 (SSL) or port 587 (STARTTLS).");
      process.exitCode = 1;
    } finally {
      transport.close();
    }
  })();
}
