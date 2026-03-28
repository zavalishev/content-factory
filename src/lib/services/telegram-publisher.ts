import { getSetting } from "@/lib/settings"

interface TelegramResult {
  ok: boolean
  messageId?: number
  error?: string
}

export async function publishToTelegram(text: string): Promise<TelegramResult> {
  const botToken = await getSetting("telegram_bot_token")
  const chatId = await getSetting("telegram_chat_id")

  const response = await fetch(
    `https://api.telegram.org/bot${botToken}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
      }),
    }
  )

  const data = await response.json()

  if (!data.ok) {
    return { ok: false, error: data.description || "Unknown Telegram error" }
  }

  return { ok: true, messageId: data.result.message_id }
}
