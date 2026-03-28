import { prisma } from "@/lib/prisma"
import { loadPrompt } from "@/lib/prompts/loader"
import { generateChat, parseJsonResponse } from "@/lib/ai/openai"
import { ContentPlanTopic, validateContentPlan } from "@/lib/ai/structured-output"
import { jsonStringify } from "@/lib/json"

// Regenerate topics that were rejected by moderator
export async function regenerateRejectedTopics(
  planMonth: Date
): Promise<{ regenerated: number; errors: string[] }> {
  const errors: string[] = []

  // 1. Get rejected topics
  const rejectedTopics = await prisma.contentPlan.findMany({
    where: {
      planMonth: planMonth,
      status: "rejected",
    },
    orderBy: { dayNumber: "asc" },
  })

  if (rejectedTopics.length === 0) {
    return { regenerated: 0, errors: [] }
  }

  // 2. Get approved topics (to avoid duplicates)
  const approvedTopics = await prisma.contentPlan.findMany({
    where: {
      planMonth: planMonth,
      status: "approved",
    },
    select: { topicTitle: true, direction: true },
  })

  // 3. Build regeneration prompt
  const systemPrompt = await loadPrompt("content-plan.system")

  const rejectedList = rejectedTopics
    .map(
      (t) =>
        `- День ${t.dayNumber} (${t.planDate.toISOString().split("T")[0]}): "${t.topicTitle}" [${t.direction}] — Причина отклонения: ${t.moderatorComment || "не указана"}`
    )
    .join("\n")

  const approvedList = approvedTopics
    .map((t) => `- "${t.topicTitle}" [${t.direction}]`)
    .join("\n")

  const userPrompt = `Нужно заменить ${rejectedTopics.length} отклонённых топиков.

## ОТКЛОНЁННЫЕ ТОПИКИ (заменить новыми):
${rejectedList}

## УЖЕ ОДОБРЕННЫЕ ТОПИКИ (НЕ дублировать):
${approvedList}

Создай ${rejectedTopics.length} НОВЫХ топиков на те же даты. Верни JSON: { "plan_month": "...", "topics": [...] }`

  // 4. Call OpenAI
  const result = await generateChat({
    systemPrompt,
    userPrompt,
    jsonMode: true,
  })

  const parsed = parseJsonResponse<{ plan_month: string; topics: ContentPlanTopic[] }>(
    result.content
  )

  // 5. Replace rejected topics
  let regenerated = 0
  for (const newTopic of parsed.topics) {
    const original = rejectedTopics.find(
      (t) => t.dayNumber === newTopic.day_number
    )
    if (!original) continue

    try {
      // Mark old as "replaced"
      await prisma.contentPlan.update({
        where: { id: original.id },
        data: { status: "replaced" },
      })

      // Create new topic
      await prisma.contentPlan.create({
        data: {
          planMonth: planMonth,
          planDate: new Date(newTopic.plan_date),
          dayNumber: newTopic.day_number,
          topicTitle: newTopic.topic_title,
          direction: newTopic.direction,
          contentType: newTopic.content_type,
          targetAudience: newTopic.target_audience,
          whyImportant: newTopic.why_important,
          keyPoints: jsonStringify(newTopic.key_points),
          seasonRelevance: newTopic.season_relevance,
          priority: newTopic.priority,
          status: "pending",
          researchStatus: "pending",
          generationStatus: "pending",
          processingStatus: "pending",
        },
      })
      regenerated++
    } catch (e) {
      errors.push(`Day ${newTopic.day_number}: ${(e as Error).message}`)
    }
  }

  return { regenerated, errors }
}
