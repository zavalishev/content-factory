import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET /api/prompts - list all prompts (without content for listing)
export async function GET() {
  try {
    const prompts = await prisma.prompt.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        version: true,
        isActive: true,
        updatedAt: true,
      },
      orderBy: { slug: "asc" },
    })

    return NextResponse.json(prompts)
  } catch (error) {
    console.error("Failed to fetch prompts:", error)
    return NextResponse.json(
      { error: "Failed to fetch prompts" },
      { status: 500 }
    )
  }
}
