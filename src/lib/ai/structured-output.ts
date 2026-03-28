// Validation schemas for AI responses

export interface ContentPlanTopic {
  plan_date: string
  day_number: number
  topic_title: string
  direction: string
  content_type: string
  target_audience: string
  why_important: string
  key_points: string[]
  season_relevance: string
  priority: string
}

export interface ContentPlanResponse {
  plan_month: string
  topics: ContentPlanTopic[]
}

export interface PlatformPost {
  platform: string
  post_title?: string
  post_body: string
  hashtags: string[]
  char_count?: number
  emoji_used?: string[]
}

export interface SocialPostsResponse {
  topic_id?: number
  generation_date?: string
  posts: PlatformPost[]
}

const VALID_CONTENT_TYPES = ["educational", "case", "news", "promo"]
const VALID_SEASONS = ["winter", "spring", "summer", "autumn", "all_year"]
const VALID_PRIORITIES = ["high", "medium", "low"]
const VALID_PLATFORMS = [
  "vk", "ok", "linkedin", "telegram", "dzen", "vc", "tjournal", "threads",
]

// Platform character limits for validation
const PLATFORM_MAX_CHARS: Record<string, number> = {
  vk: 2000,
  ok: 1200,
  linkedin: 2000,
  telegram: 700,
  dzen: 6000,
  vc: 3000,
  tjournal: 1500,
  threads: 500,
}

export function validateContentPlan(data: unknown): {
  valid: boolean
  errors: string[]
  result?: ContentPlanResponse
} {
  const errors: string[] = []
  const plan = data as ContentPlanResponse

  if (!plan || typeof plan !== "object") {
    return { valid: false, errors: ["Response is not an object"] }
  }

  if (!plan.plan_month) {
    errors.push("Missing plan_month")
  }

  if (!Array.isArray(plan.topics)) {
    return { valid: false, errors: ["topics is not an array"] }
  }

  for (let i = 0; i < plan.topics.length; i++) {
    const topic = plan.topics[i]
    if (!topic.topic_title) errors.push(`Topic ${i + 1}: missing topic_title`)
    if (!topic.plan_date) errors.push(`Topic ${i + 1}: missing plan_date`)
    if (!topic.content_type) {
      errors.push(`Topic ${i + 1}: missing content_type`)
    }
    if (!topic.season_relevance) {
      errors.push(`Topic ${i + 1}: missing season_relevance`)
    }
    if (!topic.priority) {
      errors.push(`Topic ${i + 1}: missing priority`)
    }
  }

  return { valid: errors.length === 0, errors, result: plan }
}

// Normalize GPT response: convert object format { "vk": {...} } to array format [{ platform: "vk", ... }]
// Also maps "text" → "post_body" for backward compatibility
export function normalizeSocialPosts(data: unknown): SocialPostsResponse {
  const raw = data as Record<string, unknown>
  if (!raw || typeof raw !== "object") return { posts: [] }

  const posts = raw.posts

  // If posts is an object (keyed by platform), convert to array
  if (posts && typeof posts === "object" && !Array.isArray(posts)) {
    const postsObj = posts as Record<string, Record<string, unknown>>
    const postsArray: PlatformPost[] = []
    for (const [platform, postData] of Object.entries(postsObj)) {
      postsArray.push({
        platform,
        post_body: (postData.post_body || postData.text || "") as string,
        post_title: (postData.post_title || postData.title) as string | undefined,
        hashtags: (postData.hashtags || []) as string[],
        char_count: postData.char_count as number | undefined,
        emoji_used: (postData.emoji_used || []) as string[],
      })
    }
    return { ...raw, posts: postsArray } as SocialPostsResponse
  }

  return raw as unknown as SocialPostsResponse
}

// Validate a single post for one platform (used by per-platform generation)
export function validateSinglePost(data: unknown, expectedPlatform: string): {
  valid: boolean
  errors: string[]
  warnings: string[]
  result?: PlatformPost
} {
  const errors: string[] = []
  const warnings: string[] = []
  const raw = data as Record<string, unknown>

  if (!raw || typeof raw !== "object") {
    return { valid: false, errors: ["Response is not an object"], warnings }
  }

  const post_body = (raw.post_body || raw.text || "") as string
  if (!post_body || post_body.trim().length === 0) {
    return { valid: false, errors: ["Empty post_body"], warnings }
  }

  const maxChars = PLATFORM_MAX_CHARS[expectedPlatform]
  if (maxChars && post_body.length > maxChars * 1.2) {
    warnings.push(`post_body (${post_body.length}) exceeds limit (${maxChars})`)
  }

  const result: PlatformPost = {
    platform: expectedPlatform,
    post_body,
    post_title: raw.post_title as string | undefined,
    hashtags: (raw.hashtags || []) as string[],
    char_count: raw.char_count as number | undefined,
    emoji_used: (raw.emoji_used || []) as string[],
  }

  return { valid: true, errors, warnings, result }
}

export function validateSocialPosts(data: unknown): {
  valid: boolean
  errors: string[]
  warnings: string[]
  result?: SocialPostsResponse
} {
  const errors: string[] = []
  const warnings: string[] = []
  const response = data as SocialPostsResponse

  if (!response || typeof response !== "object") {
    return { valid: false, errors: ["Response is not an object"], warnings }
  }

  if (!Array.isArray(response.posts)) {
    return { valid: false, errors: ["posts is not an array"], warnings }
  }

  for (const post of response.posts) {
    if (!VALID_PLATFORMS.includes(post.platform)) {
      errors.push(`Invalid platform: "${post.platform}"`)
      continue
    }

    if (!post.post_body || post.post_body.trim().length === 0) {
      errors.push(`${post.platform}: empty post_body`)
      continue
    }

    const maxChars = PLATFORM_MAX_CHARS[post.platform]
    if (maxChars && post.post_body.length > maxChars * 1.2) {
      warnings.push(
        `${post.platform}: post_body (${post.post_body.length}) exceeds limit (${maxChars})`
      )
    }
  }

  // Check all 8 platforms present
  const platforms = response.posts.map((p) => p.platform)
  for (const p of VALID_PLATFORMS) {
    if (!platforms.includes(p)) {
      warnings.push(`Missing post for platform: ${p}`)
    }
  }

  return { valid: errors.length === 0, errors, warnings, result: response }
}

// Strip markdown from post body (for non-markdown platforms)
const MARKDOWN_PLATFORMS = new Set(["telegram", "dzen"])

export function cleanPostBody(body: string, platform: string): string {
  if (MARKDOWN_PLATFORMS.has(platform)) {
    return body
  }

  return body
    .replace(/\*\*(.*?)\*\*/g, "$1")  // bold
    .replace(/\*(.*?)\*/g, "$1")      // italic
    .replace(/__(.*?)__/g, "$1")      // bold alt
    .replace(/_(.*?)_/g, "$1")        // italic alt
    .replace(/~~(.*?)~~/g, "$1")      // strikethrough
    .replace(/`(.*?)`/g, "$1")        // inline code
    .replace(/#{1,6}\s/g, "")         // headings
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // links
    .replace(/^\s*[-*+]\s/gm, "- ")   // normalize list bullets
    .trim()
}
