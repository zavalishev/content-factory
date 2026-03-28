import { prisma } from "@/lib/prisma"

// Load active prompt by slug
export async function loadPrompt(slug: string): Promise<string> {
  const prompt = await prisma.prompt.findFirst({
    where: { slug, isActive: true },
  })

  if (!prompt) {
    throw new Error(`Prompt "${slug}" not found or inactive`)
  }

  return prompt.content
}

// Render a template prompt with variables
// Replaces {{variable}} with values from the data object
export function renderPrompt(
  template: string,
  data: Record<string, string | number | string[]>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = data[key]
    if (value === undefined) return `{{${key}}}`
    if (Array.isArray(value)) {
      return value.map((item, i) => `${i + 1}. ${item}`).join("\n")
    }
    return String(value)
  })
}
