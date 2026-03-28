import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    const body = await request.json().catch(() => ({}));
    const { reason } = body;

    const post = await prisma.publishedContent.update({
      where: { id: parseInt(id) },
      data: {
        status: "rejected",
        updatedAt: new Date(),
      },
    });

    return NextResponse.json(post);
  } catch (error) {
    console.error("Error rejecting post:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
