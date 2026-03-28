import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET /api/prompts/:slug - get prompt with full content
export async function GET(
  request: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const prompt = await prisma.prompt.findUnique({
      where: { slug: params.slug },
    })

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt not found" },
        { status: 404 }
      )
    }

    return NextResponse.json(prompt)
  } catch (error) {
    console.error("Failed to fetch prompt:", error)
    return NextResponse.json(
      { error: "Failed to fetch prompt" },
      { status: 500 }
    )
  }
}

// PUT /api/prompts/:slug - update prompt content
export async function PUT(
  request: Request,
  { params }: { params: { slug: string } }
) {
  try {
    const body = await request.json()
    const { content, name } = body

    if (!content) {
      return NextResponse.json(
        { error: "Content is required" },
        { status: 400 }
      )
    }

    const existing = await prisma.prompt.findUnique({
      where: { slug: params.slug },
    })

    if (!existing) {
      return NextResponse.json(
        { error: "Prompt not found" },
        { status: 404 }
      )
    }

    const updated = await prisma.prompt.update({
      where: { slug: params.slug },
      data: {
        content,
        ...(name ? { name } : {}),
        version: existing.version + 1,
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error("Failed to update prompt:", error)
    return NextResponse.json(
      { error: "Failed to update prompt" },
      { status: 500 }
    )
  }
}
