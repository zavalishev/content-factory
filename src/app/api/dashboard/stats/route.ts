import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [totalTopics, topicsByStatus, totalPosts, postsByStatus, postsByPlatform] =
      await Promise.all([
        prisma.contentPlan.count(),
        prisma.contentPlan.groupBy({
          by: ["generationStatus"],
          _count: true,
        }),
        prisma.publishedContent.count(),
        prisma.publishedContent.groupBy({
          by: ["status"],
          _count: true,
        }),
        prisma.publishedContent.groupBy({
          by: ["platform"],
          _count: true,
        }),
      ]);

    const statusCounts = Object.fromEntries(
      topicsByStatus.map((s) => [s.generationStatus, s._count])
    );

    const postStatusCounts = Object.fromEntries(postsByStatus.map((s) => [s.status, s._count]));

    const platformCounts = Object.fromEntries(postsByPlatform.map((p) => [p.platform, p._count]));

    return NextResponse.json({
      totalTopics,
      pendingTopics: statusCounts["pending"] || 0,
      completedTopics: statusCounts["completed"] || 0,
      totalPosts,
      draftPosts: postStatusCounts["draft"] || 0,
      approvedPosts: postStatusCounts["approved"] || 0,
      rejectedPosts: postStatusCounts["rejected"] || 0,
      platformCounts,
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
