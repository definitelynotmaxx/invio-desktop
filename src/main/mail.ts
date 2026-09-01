import { createTransport } from 'nodemailer'
import { loadConfig, getSmtpPassword } from './config'

export class MailError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MailError'
  }
}

export async function sendMail(payload: {
  to: string[]
  subject: string
  text: string
  attachment?: { filename: string; contentType: string; data: ArrayBuffer }
}): Promise<{ accepted: string[]; rejected: string[] }> {
  const config = await loadConfig()
  const host = config?.smtpHost
  const from = config?.smtpFrom
  if (!host || !from) {
    throw new MailError(
      'E-Mail-Versand ist nicht konfiguriert. Bitte in den Einstellungen SMTP-Daten hinterlegen.'
    )
  }

  const password = await getSmtpPassword()
  const port = config.smtpPort ?? 587
  const transporter = createTransport({
    host,
    port,
    // Port 465 = implizites SSL/TLS; Port 587/25 = STARTTLS (Automatik durch nodemailer)
    secure: port === 465,
    auth: config.smtpUser
      ? { user: config.smtpUser, pass: password ?? '' }
      : undefined
  })

  const attachments = payload.attachment
    ? [
        {
          filename: payload.attachment.filename,
          contentType: payload.attachment.contentType,
          content: Buffer.from(payload.attachment.data)
        }
      ]
    : []

  try {
    const info = await transporter.sendMail({
      from,
      to: payload.to,
      subject: payload.subject,
      text: payload.text,
      attachments
    })
    const toAddress = (addr: string | { address?: string }): string =>
      typeof addr === 'string' ? addr : (addr.address ?? '')
    return {
      accepted: info.accepted.map(toAddress),
      rejected: info.rejected.map(toAddress)
    }
  } finally {
    transporter.close()
  }
}