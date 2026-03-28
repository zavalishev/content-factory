import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { invalidateSettingsCache } from "@/lib/settings"
import { resetOpenAIClient } from "@/lib/ai/openai"

// Mask secret values for display
function maskSecret(value: string): string {
  if (!value || value.length < 8) return "••••••••"
  return value.slice(0, 4) + "••••" + value.slice(-4)
}

// GET /api/settings - list all settings grouped
export async function GET() {
  try {
    const settings = await prisma.setting.findMany({
      orderBy: [{ group: "asc" }, { key: "asc" }],
    })

    // Mask secret values before sending to client
    const masked = settings.map((s) => ({
      ...s,
      value: s.type === "secret" ? maskSecret(s.value) : s.value,
    }))

    // Group by group field
    const grouped = masked.reduce(
      (acc, setting) => {
        if (!acc[setting.group]) acc[setting.group] = []
        acc[setting.group].push(setting)
        return acc
      },
      {} as Record<string, typeof masked>
    )

    return NextResponse.json(grouped)
  } catch (error) {
    console.error("Failed to fetch settings:", error)
    return NextResponse.json(
      { error: "Failed to fetch settings" },
      { status: 500 }
    )
  }
}

// PUT /api/settings - update multiple settings
export async function PUT(request: Request) {
  try {
    const body = await request.json()
    const updates: { key: string; value: string }[] = body.settings

    if (!Array.isArray(updates)) {
      return NextResponse.json(
        { error: "Expected { settings: [{ key, value }] }" },
        { status: 400 }
      )
    }

    const results = []
    for (const { key, value } of updates) {
      // Skip if value is masked (not changed)
      if (value.includes("••••")) continue

      const updated = await prisma.setting.update({
        where: { key },
        data: { value },
      })
      results.push({ key: updated.key, updated: true })
    }

    // Сбросить кеши после обновления настроек
    invalidateSettingsCache()
    if (results.some((r) => r.key === "openai_api_key")) {
      resetOpenAIClient()
    }

    return NextResponse.json({ updated: results.length, results })
  } catch (error) {
    console.error("Failed to update settings:", error)
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    )
  }
}
