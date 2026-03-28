import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getJobStats } from "@/lib/agent-jobs";

// GET /api/jobs - получить список задач с фильтрами
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const topicId = searchParams.get("topicId");
    const postId = searchParams.get("postId");
    const status = searchParams.get("status");
    const action = searchParams.get("action");
    const limit = parseInt(searchParams.get("limit") || "50");

    const where: Record<string, unknown> = {};

    if (topicId) where.topicId = parseInt(topicId);
    if (postId) where.postId = parseInt(postId);
    if (status) where.status = status;
    if (action) where.action = action;

    const jobs = await prisma.agentJob.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    const stats = await getJobStats();

    return NextResponse.json({ jobs, stats });
  } catch (error) {
    console.error("Error fetching jobs:", error);
    return NextResponse.json(
      { error: "Failed to fetch jobs" },
      { status: 500 }
    );
  }
}
