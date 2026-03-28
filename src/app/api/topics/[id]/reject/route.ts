import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/topics/[id]/reject - Reject topic
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const topicId = parseInt(id);

    const body = await request.json().catch(() => ({}));
    const { reason } = body;

    // Update topic status to rejected
    const topic = await prisma.contentPlan.update({
      where: { id: topicId },
      data: {
        status: "rejected",
        moderatorComment: reason || null,
      },
    });

    return NextResponse.json({
      success: true,
      topic,
      message: "Topic rejected.",
    });
  } catch (error) {
    console.error("Error rejecting topic:", error);
    return NextResponse.json(
      { error: "Failed to reject topic" },
      { status: 500 }
    );
  }
}
