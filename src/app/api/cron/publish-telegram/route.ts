import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getSettingOrDefault } from "@/lib/settings"
import { publishToTelegram } from "@/lib/services/telegram-publisher"

// POST /api/cron/publish-telegram
// Вызывается каждую минуту. Проверяет настройку telegram_publish_time
// и публикует approved Telegram-посты на сегодня, если время совпало.

export async function POST(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET
    if (cronSecret) {
      const providedSecret = request.headers.get("Authorization")
      if (providedSecret !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
    }

    // Проверяем время публикации (МСК = UTC+3)
    const publishTime = await getSettingOrDefault("telegram_publish_time", "10:00")
    const [targetHour, targetMinute] = publishTime.split(":").map(Number)

    const now = new Date()
    // Конвертируем в МСК
    const mskOffset = 3 * 60
    const utcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes()
    const mskMinutes = (utcMinutes + mskOffset) % (24 * 60)
    const mskHour = Math.floor(mskMinutes / 60)
    const mskMinute = mskMinutes % 60

    if (mskHour !== targetHour || mskMinute !== targetMinute) {
      return NextResponse.json({
        success: true,
        skipped: true,
        reason: `Not publish time yet (now ${String(mskHour).padStart(2, "0")}:${String(mskMinute).padStart(2, "0")} MSK, target ${publishTime})`,
      })
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    // Найти approved Telegram-посты на сегодня
    const posts = await prisma.publishedContent.findMany({
      where: {
        platform: "telegram",
        status: "approved",
        contentPlan: {
          planDate: {
            gte: today,
            lt: tomorrow,
          },
        },
      },
      include: {
        contentPlan: { select: { topicTitle: true, planDate: true } },
      },
    })

    if (posts.length === 0) {
      console.log("[Cron] No approved Telegram posts for today")
      return NextResponse.json({
        success: true,
        published: 0,
        message: "No approved Telegram posts for today",
      })
    }

    const results = []

    for (const post of posts) {
      const result = await publishToTelegram(post.postBody)

      if (result.ok) {
        await prisma.publishedContent.update({
          where: { id: post.id },
          data: {
            status: "published",
            publishedAt: new Date(),
            platformPostId: result.messageId?.toString(),
          },
        })

        console.log(
          `[Cron] Published post #${post.id} "${post.contentPlan?.topicTitle}" to Telegram`
        )
        results.push({ id: post.id, status: "published" })
      } else {
        await prisma.publishedContent.update({
          where: { id: post.id },
          data: {
            errorMessage: result.error,
            retryCount: { increment: 1 },
          },
        })

        console.error(
          `[Cron] Failed to publish post #${post.id}: ${result.error}`
        )
        results.push({ id: post.id, status: "failed", error: result.error })
      }
    }

    return NextResponse.json({
      success: true,
      published: results.filter((r) => r.status === "published").length,
      failed: results.filter((r) => r.status === "failed").length,
      results,
    })
  } catch (error) {
    console.error("[Cron] Error publishing to Telegram:", error)
    return NextResponse.json(
      { error: "Failed to publish to Telegram" },
      { status: 500 }
    )
  }
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    endpoint: "publish-telegram",
    description:
      "POST every minute — publishes approved Telegram posts at the configured time (MSK)",
  })
}
