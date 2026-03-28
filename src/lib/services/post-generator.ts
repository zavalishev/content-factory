import { prisma } from "@/lib/prisma"
import { loadPrompt, renderPrompt } from "@/lib/prompts/loader"
import { generateChat, parseJsonResponse } from "@/lib/ai/openai"
import { PLATFORMS, Platform } from "@/lib/constants"
import {
  validateSinglePost,
  cleanPostBody,
  PlatformPost,
} from "@/lib/ai/structured-output"
import { jsonParse, jsonStringify } from "@/lib/json"
import { POST_FORMAT } from "@/lib/ai/formats"
import { getSettingOrDefault } from "@/lib/settings"

export interface GeneratePostsResult {
  topicId: number
  postsCreated: number
  warnings: string[]
  errors: string[]
}

// Generate a single post for one platform
async function generateSinglePost(
  platform: Platform,
  basePrompt: string,
  platformPrompt: string,
  userPrompt: string,
): Promise<{ post: PlatformPost; warnings: string[] }> {
  const systemPrompt = `${basePrompt}\n\n## ТРЕБОВАНИЯ ДЛЯ ПЛАТФОРМЫ\n\n${platformPrompt}${POST_FORMAT}`

  const result = await generateChat({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    maxTokens: 4000,
  })

  const parsed = parseJsonResponse<Record<string, unknown>>(result.content)
  const validation = validateSinglePost(parsed, platform)

  if (!validation.result) {
    throw new Error(`Validation failed: ${validation.errors.join(", ")}`)
  }

  return { post: validation.result, warnings: validation.warnings }
}

export async function generatePostsForTopic(
  topicId: number
): Promise<GeneratePostsResult> {
  const errors: string[] = []
  const warnings: string[] = []

  // 1. Load topic with research
  const topic = await prisma.contentPlan.findUnique({
    where: { id: topicId },
    include: { rawMaterial: true },
  })

  if (!topic) throw new Error(`Topic ${topicId} not found`)
  if (!topic.rawMaterial) {
    throw new Error(`Topic ${topicId} has no research material`)
  }

  // 2. Update status
  await prisma.contentPlan.update({
    where: { id: topicId },
    data: { generationStatus: "processing" },
  })

  try {
    // 3. Load base prompt + all platform prompts + user template in parallel
    const promptKeys = [
      "social-posts.base",
      ...PLATFORMS.map(p => `social-posts.platform.${p}`),
      "social-posts.user-template",
    ]
    const promptResults = await Promise.all(
      promptKeys.map(slug => loadPrompt(slug))
    )

    // Add company context to base prompt
    const companyName = await getSettingOrDefault("company_name", "")
    const companyDesc = await getSettingOrDefault("company_description", "")
    const companyContext = companyName || companyDesc
      ? `\n\n## О КОМПАНИИ\n\n${companyName ? `**${companyName}**\n` : ""}${companyDesc}`
      : ""

    const basePrompt = promptResults[0] + companyContext
    const platformPrompts: Record<string, string> = {}
    for (let i = 0; i < PLATFORMS.length; i++) {
      platformPrompts[PLATFORMS[i]] = promptResults[i + 1]
    }
    const userTemplate = promptResults[promptResults.length - 1]

    // 4. Build user prompt from template
    const keyPoints = jsonParse<string[]>(topic.keyPoints, [])

    const userPrompt = renderPrompt(userTemplate, {
      id: topic.id,
      plan_date: topic.planDate.toISOString().split("T")[0],
      topic_title: topic.topicTitle,
      direction: topic.direction,
      content_type: topic.contentType,
      target_audience: topic.targetAudience || "",
      why_important: topic.whyImportant || "",
      key_points: keyPoints,
      season_relevance: topic.seasonRelevance || "",
      priority: topic.priority || "",
      research_content: topic.rawMaterial.rawContent,
    })

    // 5. Generate all 8 posts in parallel
    const results = await Promise.allSettled(
      PLATFORMS.map(platform =>
        generateSinglePost(
          platform,
          basePrompt,
          platformPrompts[platform],
          userPrompt,
        )
      )
    )

    // 6. Process results, save to DB
    let postsCreated = 0

    for (let i = 0; i < PLATFORMS.length; i++) {
      const platform = PLATFORMS[i]
      const result = results[i]

      if (result.status === "rejected") {
        errors.push(`${platform}: ${result.reason?.message || "Unknown error"}`)
        continue
      }

      const { post, warnings: postWarnings } = result.value
      warnings.push(...postWarnings.map(w => `${platform}: ${w}`))

      try {
        const cleanedBody = cleanPostBody(post.post_body, platform)

        await prisma.publishedContent.upsert({
          where: {
            contentPlanId_platform: {
              contentPlanId: topicId,
              platform,
            },
          },
          update: {
            postTitle: post.post_title || null,
            postBody: cleanedBody,
            hashtags: jsonStringify(post.hashtags || []),
            charCount: cleanedBody.length,
            emojiUsed: jsonStringify(post.emoji_used || []),
            status: "draft",
            generatedAt: new Date(),
            errorMessage: null,
          },
          create: {
            contentPlanId: topicId,
            platform,
            postTitle: post.post_title || null,
            postBody: cleanedBody,
            hashtags: jsonStringify(post.hashtags || []),
            charCount: cleanedBody.length,
            emojiUsed: jsonStringify(post.emoji_used || []),
            status: "draft",
            generatedAt: new Date(),
          },
        })
        postsCreated++
      } catch (e) {
        errors.push(`${platform}: ${(e as Error).message}`)
      }
    }

    // 7. Update topic status
    await prisma.contentPlan.update({
      where: { id: topicId },
      data: {
        generationStatus: "completed",
        contentCreatedAt: new Date(),
      },
    })

    return { topicId, postsCreated, warnings, errors }
  } catch (e) {
    await prisma.contentPlan.update({
      where: { id: topicId },
      data: { generationStatus: "failed" },
    })
    throw e
  }
}

// Regenerate a single post for a specific platform
export async function regeneratePost(
  postId: number
): Promise<{ postId: number; platform: string }> {
  const post = await prisma.publishedContent.findUnique({
    where: { id: postId },
    include: {
      contentPlan: {
        include: { rawMaterial: true },
      },
    },
  })

  if (!post || !post.contentPlan) {
    throw new Error(`Post ${postId} not found`)
  }

  if (!post.contentPlan.rawMaterial) {
    throw new Error(`Topic has no research material`)
  }

  const topic = post.contentPlan
  const platform = post.platform as Platform

  // Load base + platform-specific prompt
  const [basePrompt, platformPrompt] = await Promise.all([
    loadPrompt("social-posts.base"),
    loadPrompt(`social-posts.platform.${platform}`),
  ])
  const systemPrompt = `${basePrompt}\n\n## ТРЕБОВАНИЯ ДЛЯ ПЛАТФОРМЫ\n\n${platformPrompt}${POST_FORMAT}`

  const keyPoints = jsonParse<string[]>(topic.keyPoints, []).join("\n")

  const userPrompt = `Сгенерируй пост для платформы ${platform}.

## ТОПИК
**Название:** ${topic.topicTitle}
**Направление:** ${topic.direction}
**Тип контента:** ${topic.contentType}
**ЦА:** ${topic.targetAudience}
**Почему важно:** ${topic.whyImportant}
**Ключевые пункты:**
${keyPoints}

## RESEARCH МАТЕРИАЛ
${topic.rawMaterial!.rawContent}`

  const result = await generateChat({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    maxTokens: 4000,
  })

  const parsed = parseJsonResponse<Record<string, unknown>>(result.content)
  const validation = validateSinglePost(parsed, platform)

  if (!validation.result) {
    throw new Error(`Validation failed: ${validation.errors.join(", ")}`)
  }

  const newPost = validation.result
  const cleanedBody = cleanPostBody(newPost.post_body, platform)

  // Save version before updating
  const versionCount = await prisma.postVersion.count({
    where: { publishedContentId: postId },
  })

  await prisma.postVersion.create({
    data: {
      publishedContentId: postId,
      versionNumber: versionCount + 1,
      postBody: post.postBody,
      hashtags: post.hashtags,
      charCount: post.charCount,
      changeReason: "regeneration",
      createdBy: "ai",
    },
  })

  await prisma.publishedContent.update({
    where: { id: postId },
    data: {
      postBody: cleanedBody,
      hashtags: jsonStringify(newPost.hashtags || []),
      charCount: cleanedBody.length,
      emojiUsed: jsonStringify(newPost.emoji_used || []),
      status: "draft",
      generatedAt: new Date(),
      errorMessage: null,
    },
  })

  return { postId, platform: post.platform }
}
