import { NextResponse } from "next/server"
import { publishToTelegram } from "@/lib/services/telegram-publisher"

// POST /api/settings/test-telegram
// Отправляет тестовое сообщение в Telegram-канал

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const text = body.text?.trim()

    if (!text) {
      return NextResponse.json(
        { error: "Введите текст сообщения" },
        { status: 400 }
      )
    }

    const result = await publishToTelegram(text)

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Не удалось отправить сообщение" },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      messageId: result.messageId,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Ошибка отправки"
    console.error("[Test Telegram]", error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
