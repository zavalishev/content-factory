import { prisma } from "@/lib/prisma"
import { loadPrompt } from "@/lib/prompts/loader"
import { generateChat, parseJsonResponse } from "@/lib/ai/openai"
import {
  validateContentPlan,
  ContentPlanResponse,
} from "@/lib/ai/structured-output"
import { jsonStringify } from "@/lib/json"
import { CONTENT_PLAN_FORMAT } from "@/lib/ai/formats"
import { getSettingOrDefault } from "@/lib/settings"

// Month names in Russian for prompt
const MONTH_NAMES_RU = [
  "январь", "февраль", "март", "апрель", "май", "июнь",
  "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь",
]

export interface GenerateContentPlanResult {
  topicsCreated: number
  planMonth: string
  errors: string[]
}

export async function generateContentPlan(
  month: number, // 1-12
  year: number
): Promise<GenerateContentPlanResult> {
  const errors: string[] = []

  // 1. Load system prompt + company context + hardcoded format
  const promptContent = await loadPrompt("content-plan.system")
  const companyName = await getSettingOrDefault("company_name", "")
  const companyDesc = await getSettingOrDefault("company_description", "")

  const companyContext = companyName || companyDesc
    ? `\n\n## О КОМПАНИИ\n\n${companyName ? `**${companyName}**\n` : ""}${companyDesc}`
    : ""

  const systemPrompt = promptContent + companyContext + CONTENT_PLAN_FORMAT

  // 2. Build user prompt
  const monthName = MONTH_NAMES_RU[month - 1]
  const userPrompt = `Создай контент-план на ${monthName} ${year}.`

  // 3. Call OpenAI
  const result = await generateChat({
    systemPrompt,
    userPrompt,
    jsonMode: true,
  })

  // 4. Parse and validate
  let plan: ContentPlanResponse
  try {
    plan = parseJsonResponse<ContentPlanResponse>(result.content)
  } catch (e) {
    throw new Error(`Failed to parse content plan JSON: ${(e as Error).message}`)
  }

  const validation = validateContentPlan(plan)
  if (!validation.valid) {
    errors.push(...validation.errors)
    // Continue anyway — save what we can
  }

  // 5. Save to DB
  const planMonth = new Date(year, month - 1, 1)
  let topicsCreated = 0

  for (const topic of plan.topics) {
    try {
      const planDate = new Date(topic.plan_date)

      await prisma.contentPlan.upsert({
        where: {
          planMonth_dayNumber: {
            planMonth: planMonth,
            dayNumber: topic.day_number,
          },
        },
        update: {
          topicTitle: topic.topic_title,
          direction: topic.direction,
          contentType: topic.content_type,
          targetAudience: topic.target_audience,
          whyImportant: topic.why_important,
          keyPoints: jsonStringify(topic.key_points),
          seasonRelevance: topic.season_relevance,
          priority: topic.priority,
          planDate: planDate,
        },
        create: {
          planMonth: planMonth,
          planDate: planDate,
          dayNumber: topic.day_number,
          topicTitle: topic.topic_title,
          direction: topic.direction,
          contentType: topic.content_type,
          targetAudience: topic.target_audience,
          whyImportant: topic.why_important,
          keyPoints: jsonStringify(topic.key_points),
          seasonRelevance: topic.season_relevance,
          priority: topic.priority,
          status: "pending",
          researchStatus: "pending",
          generationStatus: "pending",
          processingStatus: "pending",
        },
      })
      topicsCreated++
    } catch (e) {
      errors.push(`Topic "${topic.topic_title}": ${(e as Error).message}`)
    }
  }

  return {
    topicsCreated,
    planMonth: `${year}-${String(month).padStart(2, "0")}-01`,
    errors,
  }
}
