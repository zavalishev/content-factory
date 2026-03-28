import OpenAI from "openai"
import { getSetting, getSettingOrDefault } from "@/lib/settings"

let clientInstance: OpenAI | null = null

async function getClient(): Promise<OpenAI> {
  if (clientInstance) return clientInstance
  const apiKey = await getSetting("openai_api_key")
  clientInstance = new OpenAI({ apiKey })
  return clientInstance
}

// Reset client when API key changes
export function resetOpenAIClient() {
  clientInstance = null
}

export interface ChatOptions {
  systemPrompt: string
  userPrompt: string
  jsonMode?: boolean
  maxTokens?: number
  temperature?: number
}

export interface ChatResult {
  content: string
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

// Models that don't support custom temperature
const FIXED_TEMP_MODELS = ["gpt-5", "gpt-5-mini", "o1", "o3", "o3-mini", "o4-mini"]

function isFixedTempModel(model: string): boolean {
  return FIXED_TEMP_MODELS.some((m) => model.startsWith(m))
}

export async function generateChat(options: ChatOptions): Promise<ChatResult> {
  const client = await getClient()
  const model = await getSettingOrDefault("openai_model", "gpt-4o-mini")
  const defaultTemp = parseFloat(
    await getSettingOrDefault("openai_temperature", "0.7")
  )
  const defaultMaxTokens = parseInt(
    await getSettingOrDefault("openai_max_tokens", "16000")
  )

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: options.systemPrompt },
      { role: "user", content: options.userPrompt },
    ],
    ...(isFixedTempModel(model) ? {} : { temperature: options.temperature ?? defaultTemp }),
    max_completion_tokens: options.maxTokens ?? defaultMaxTokens,
    ...(options.jsonMode
      ? { response_format: { type: "json_object" } }
      : {}),
  })

  const content = response.choices[0]?.message?.content || ""
  const usage = response.usage

  return {
    content,
    usage: {
      promptTokens: usage?.prompt_tokens || 0,
      completionTokens: usage?.completion_tokens || 0,
      totalTokens: usage?.total_tokens || 0,
    },
  }
}

// Parse JSON from GPT response, handling markdown code blocks
export function parseJsonResponse<T>(raw: string): T {
  let cleaned = raw.trim()

  // Remove markdown code blocks if present
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "")
  }

  return JSON.parse(cleaned)
}
