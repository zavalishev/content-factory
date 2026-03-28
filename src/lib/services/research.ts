import { prisma } from "@/lib/prisma"
import { loadPrompt } from "@/lib/prompts/loader"
import { research as callPerplexity } from "@/lib/ai/perplexity"
import { jsonParse, jsonStringify } from "@/lib/json"
import { getSettingOrDefault } from "@/lib/settings"

export interface ResearchTopicResult {
  topicId: number
  rawMaterialId: number
  contentLength: number
  citationsCount: number
}

export async function researchTopic(
  topicId: number
): Promise<ResearchTopicResult> {
  // 1. Load topic
  const topic = await prisma.contentPlan.findUnique({
    where: { id: topicId },
  })

  if (!topic) throw new Error(`Topic ${topicId} not found`)

  // 2. Update status
  await prisma.contentPlan.update({
    where: { id: topicId },
    data: { researchStatus: "processing" },
  })

  try {
    // 3. Load research system prompt + company context
    const basePrompt = await loadPrompt("research.system")
    const companyName = await getSettingOrDefault("company_name", "")
    const companyDesc = await getSettingOrDefault("company_description", "")
    const companyContext = companyName || companyDesc
      ? `\n\nКонтекст: ${companyName ? companyName + " — " : ""}${companyDesc}`
      : ""
    const systemPrompt = basePrompt + companyContext

    // 4. Build user prompt
    const keyPointsArr = jsonParse<string[]>(topic.keyPoints, [])
    const keyPoints = keyPointsArr.join(", ")

    const userPrompt = `Тема: ${topic.topicTitle}
Направление: ${topic.direction}
Тип контента: ${topic.contentType}
Целевая аудитория: ${topic.targetAudience}
Почему важно: ${topic.whyImportant || ""}
Ключевые пункты: ${keyPoints}
Сезонность: ${topic.seasonRelevance || ""}`

    // 5. Call Perplexity
    const result = await callPerplexity(systemPrompt, userPrompt)

    // 6. Save raw material
    const rawMaterial = await prisma.rawMaterial.create({
      data: {
        sourceType: "perplexity_research",
        rawContent: result.content,
        metadata: jsonStringify({
          citations: result.citations,
          usage: result.usage,
          topicId: topicId,
          topicTitle: topic.topicTitle,
        }),
        status: "processed",
      },
    })

    // 7. Link to topic and update status
    await prisma.contentPlan.update({
      where: { id: topicId },
      data: {
        rawMaterialId: rawMaterial.id,
        researchStatus: "completed",
        researchedAt: new Date(),
      },
    })

    return {
      topicId,
      rawMaterialId: rawMaterial.id,
      contentLength: result.content.length,
      citationsCount: result.citations.length,
    }
  } catch (e) {
    // Update status on failure
    await prisma.contentPlan.update({
      where: { id: topicId },
      data: { researchStatus: "failed" },
    })
    throw e
  }
}
