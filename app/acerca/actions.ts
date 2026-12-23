"use server";

import { Resend } from "resend";

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }
  | { status: "error"; message: string };

const MAX_NAME = 80;
const MAX_EMAIL = 254;
const MAX_MSG = 2000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";

const ERR_VALIDATION = "[ERR] Revisa los campos e inténtalo de nuevo.";
const ERR_SEND = "[ERR] No se pudo enviar el mensaje. Inténtalo más tarde.";

function readField(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function sendContact(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const name = readField(formData, "name");
  const email = readField(formData, "email");
  const msg = readField(formData, "msg");

  if (
    !name ||
    !email ||
    !msg ||
    name.length > MAX_NAME ||
    email.length > MAX_EMAIL ||
    msg.length > MAX_MSG ||
    !EMAIL_RE.test(email)
  ) {
    return { status: "error", message: ERR_VALIDATION };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM;

  if (!apiKey || !to) {
    console.error(
      "[contacto] Faltan variables de entorno:",
      [!apiKey && "RESEND_API_KEY", !to && "CONTACT_TO_EMAIL"].filter(Boolean).join(", "),
    );
    return { status: "error", message: ERR_SEND };
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to,
      replyTo: email,
      subject: `[Arcade Vault] Mensaje de ${name}`,
      text: `Nombre: ${name}\nEmail: ${email}\nMensaje: ${msg}`,
    });

    if (error) {
      console.error("[contacto] Resend devolvió un error:", error);
      return { status: "error", message: ERR_SEND };
    }
  } catch (err) {
    console.error("[contacto] Fallo al llamar a Resend:", err);
    return { status: "error", message: ERR_SEND };
  }

  return { status: "success", name };
}
