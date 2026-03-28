import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const post = await prisma.publishedContent.update({
      where: { id: parseInt(id) },
      data: {
        status: "approved",
        updatedAt: new Date(),
      },
    });

    return NextResponse.json(post);
  } catch (error) {
    console.error("Error approving post:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
