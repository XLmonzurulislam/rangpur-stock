import { connect as connectTls, type TLSSocket } from "node:tls";
import type { Document } from "mongodb";
import { withMongoDb } from "@/lib/mongodb.server";
import { buildEmailVerificationUrl, verificationEmailHtml } from "@/lib/email-verification";

export type EmailSettings = {
  gmail_address: string;
  sender_name: string;
  has_app_password: boolean;
  updated_at: string;
};

type GmailCredentials = {
  address: string;
  appPassword: string;
  senderName: string;
};

export function toEmailSettings(doc: Document | null): EmailSettings {
  return {
    gmail_address: typeof doc?.["gmail_address"] === "string" ? doc["gmail_address"] : "",
    sender_name: typeof doc?.["email_sender_name"] === "string" ? doc["email_sender_name"] : "Rangpur Stock",
    has_app_password: typeof doc?.["gmail_app_password_encrypted"] === "string" && doc["gmail_app_password_encrypted"].length > 0,
    updated_at: doc?.["email_updated_at"] instanceof Date ? doc["email_updated_at"].toISOString() : "",
  };
}

async function encryptionKey(secret: string): Promise<CryptoKey> {
  if (!secret) throw new Error("Secure email settings are not configured");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptGmailAppPassword(password: string, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await encryptionKey(secret),
    new TextEncoder().encode(password),
  );
  return `v1.${Buffer.from(iv).toString("base64url")}.${Buffer.from(encrypted).toString("base64url")}`;
}

export async function decryptGmailAppPassword(payload: string, secret: string): Promise<string> {
  const [version, ivText, encryptedText] = payload.split(".");
  if (version !== "v1" || !ivText || !encryptedText) throw new Error("Saved Gmail password is invalid");
  try {
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: Buffer.from(ivText, "base64url") },
      await encryptionKey(secret),
      Buffer.from(encryptedText, "base64url"),
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error("Saved Gmail password cannot be read. Save the app password again.");
  }
}

async function getGmailCredentials(uri: string, databaseName: string): Promise<GmailCredentials> {
  const secret = process.env["EMAIL_SETTINGS_ENCRYPTION_KEY"] ?? "";
  return withMongoDb(uri, databaseName, async (db) => {
    const settings = await db.collection("settings").findOne({ id: 1 });
    const address = typeof settings?.["gmail_address"] === "string" ? settings["gmail_address"].trim() : "";
    const encrypted = typeof settings?.["gmail_app_password_encrypted"] === "string" ? settings["gmail_app_password_encrypted"] : "";
    if (!address || !encrypted) throw new Error("Add your Gmail address and app password in admin settings first");
    const appPassword = (await decryptGmailAppPassword(encrypted, secret)).replace(/\s/g, "");
    return {
      address,
      appPassword,
      senderName: typeof settings?.["email_sender_name"] === "string" && settings["email_sender_name"].trim()
        ? settings["email_sender_name"].trim()
        : "Rangpur Stock",
    };
  });
}

type SmtpReply = { code: number; message: string };

class GmailSmtpConnection {
  private buffer = "";
  private lines: string[] = [];
  private waiting: Array<() => void> = [];
  private failure: Error | null = null;

  constructor(private readonly socket: TLSSocket) {
    socket.on("data", (chunk: Buffer) => {
      this.buffer += chunk.toString("utf8");
      let end = this.buffer.indexOf("\r\n");
      while (end >= 0) {
        this.lines.push(this.buffer.slice(0, end));
        this.buffer = this.buffer.slice(end + 2);
        end = this.buffer.indexOf("\r\n");
      }
      this.waiting.splice(0).forEach((wake) => wake());
    });
    socket.on("error", (error) => {
      this.failure = error;
      this.waiting.splice(0).forEach((wake) => wake());
    });
    socket.on("close", () => {
      if (!this.failure) this.failure = new Error("Gmail closed the connection");
      this.waiting.splice(0).forEach((wake) => wake());
    });
  }

  private async line(): Promise<string> {
    while (!this.lines.length) {
      if (this.failure) throw this.failure;
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    return this.lines.shift() ?? "";
  }

  async reply(): Promise<SmtpReply> {
    const lines: string[] = [];
    let code = 0;
    while (true) {
      const line = await this.line();
      lines.push(line);
      const match = /^(\d{3})([ -])/.exec(line);
      if (!match) throw new Error("Gmail returned an invalid response");
      code = Number(match[1]);
      if (match[2] === " ") break;
    }
    return { code, message: lines.join("\n") };
  }

  async command(command: string, accepted: number[]): Promise<SmtpReply> {
    this.socket.write(`${command}\r\n`);
    const reply = await this.reply();
    if (!accepted.includes(reply.code)) {
      if (reply.code === 535) throw new Error("Gmail rejected the login. Check the Gmail address and app password.");
      throw new Error(`Gmail could not send the email (SMTP ${reply.code})`);
    }
    return reply;
  }

  close() {
    this.socket.end();
    this.socket.destroy();
  }
}

function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function mimeBase64(value: string): string {
  return Buffer.from(value, "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");
}

async function sendGmailMessage(credentials: GmailCredentials, recipient: string, subject: string, html: string) {
  if (/\r|\n/.test(recipient) || /\r|\n/.test(credentials.address)) throw new Error("Invalid email address");
  const socket = connectTls({ host: "smtp.gmail.com", port: 465, servername: "smtp.gmail.com" });
  socket.setTimeout(20_000, () => socket.destroy(new Error("Gmail connection timed out")));
  const connection = new GmailSmtpConnection(socket);
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once("secureConnect", resolve);
      socket.once("error", reject);
    });
    const greeting = await connection.reply();
    if (greeting.code !== 220) throw new Error("Gmail is not accepting connections");
    await connection.command("EHLO rangpurstock.local", [250]);
    const auth = Buffer.from(`\0${credentials.address}\0${credentials.appPassword}`, "utf8").toString("base64");
    await connection.command(`AUTH PLAIN ${auth}`, [235]);
    await connection.command(`MAIL FROM:<${credentials.address}>`, [250]);
    await connection.command(`RCPT TO:<${recipient}>`, [250, 251]);
    await connection.command("DATA", [354]);
    const headers = [
      `From: ${encodeHeader(credentials.senderName)} <${credentials.address}>`,
      `To: <${recipient}>`,
      `Subject: ${encodeHeader(subject)}`,
      `Message-ID: <${crypto.randomUUID()}@gmail.com>`,
      `Date: ${new Date().toUTCString()}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
    ];
    const data = `${headers.join("\r\n")}\r\n\r\n${mimeBase64(html)}\r\n.`;
    await connection.command(data, [250]);
    await connection.command("QUIT", [221]).catch(() => undefined);
  } finally {
    connection.close();
  }
}

export async function sendMongoVerificationEmail(
  uri: string,
  databaseName: string,
  email: string,
  token: string,
  origin: string,
): Promise<void> {
  const credentials = await getGmailCredentials(uri, databaseName);
  const url = buildEmailVerificationUrl(origin, email, token);
  await sendGmailMessage(credentials, email, "Verify your Rangpur Stock email", verificationEmailHtml(url));
}

export async function sendMongoGmailTest(uri: string, databaseName: string): Promise<void> {
  const credentials = await getGmailCredentials(uri, databaseName);
  await sendGmailMessage(
    credentials,
    credentials.address,
    "Rangpur Stock Gmail test",
    '<div style="font-family:Arial,sans-serif"><h2>Rangpur Stock</h2><p>Your Gmail settings are working. New account verification emails can now be sent.</p></div>',
  );
}
