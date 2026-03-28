import { getSetting, getSettingOrDefault } from "@/lib/settings"

export interface ResearchResult {
  content: string
  citations: string[]
  usage: {
    promptTokens: number
    completionTokens: number
  }
}

export async function research(
  systemPrompt: string,
  userPrompt: string
): Promise<ResearchResult> {
  const apiKey = await getSetting("perplexity_api_key")
  const model = await getSettingOrDefault("perplexity_model", "sonar-pro")

  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 4000,
      temperature: 0.2,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(
      `Perplexity API error ${response.status}: ${errorText}`
    )
  }

  const data = await response.json()
  const content = data.choices?.[0]?.message?.content || ""
  const citations = data.citations || []
  const usage = data.usage || {}

  return {
    content,
    citations,
    usage: {
      promptTokens: usage.prompt_tokens || 0,
      completionTokens: usage.completion_tokens || 0,
    },
  }
}
