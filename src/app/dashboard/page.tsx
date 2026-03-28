import { MainLayout } from "@/components/layout/main-layout";
import { prisma } from "@/lib/prisma";
import { PLATFORM_CONFIG } from "@/lib/constants";
import { DashboardClient } from "./dashboard-client";

export const dynamic = "force-dynamic";

async function getStats() {
  const [totalTopics, topicsByStatus, topicsByModerationStatus, totalPosts, postsByStatus, postsByPlatform, recentTopics] =
    await Promise.all([
      prisma.contentPlan.count(),
      prisma.contentPlan.groupBy({
        by: ["generationStatus"],
        _count: true,
      }),
      prisma.contentPlan.groupBy({
        by: ["status"],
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
      prisma.contentPlan.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: { publishedContents: true },
          },
        },
      }),
    ]);

  const statusCounts = Object.fromEntries(
    topicsByStatus.map((s) => [s.generationStatus, s._count])
  );

  const moderationStatusCounts = Object.fromEntries(
    topicsByModerationStatus.map((s) => [s.status, s._count])
  );

  const postStatusCounts = Object.fromEntries(postsByStatus.map((s) => [s.status, s._count]));

  const platformCounts = Object.fromEntries(postsByPlatform.map((p) => [p.platform, p._count]));

  return {
    totalTopics,
    pendingTopics: statusCounts["pending"] || 0,
    pendingModeration: moderationStatusCounts["pending"] || 0,
    completedTopics: statusCounts["completed"] || 0,
    totalPosts,
    draftPosts: postStatusCounts["draft"] || 0,
    approvedPosts: postStatusCounts["approved"] || 0,
    rejectedPosts: postStatusCounts["rejected"] || 0,
    platformCounts,
    recentTopics: recentTopics.map((t) => ({
      id: t.id,
      topicTitle: t.topicTitle,
      direction: t.direction,
      generationStatus: t.generationStatus,
      postsCount: t._count.publishedContents,
    })),
  };
}

export default async function DashboardPage() {
  const stats = await getStats();

  const platformData = Object.entries(PLATFORM_CONFIG).map(([key, config]) => ({
    key,
    name: config.name,
    color: config.color,
    count: stats.platformCounts[key] || 0,
    percentage: stats.totalPosts > 0 ? ((stats.platformCounts[key] || 0) / stats.totalPosts) * 100 : 0,
  }));

  return (
    <MainLayout>
      <DashboardClient
        stats={{
          totalTopics: stats.totalTopics,
          pendingTopics: stats.pendingTopics,
          pendingModeration: stats.pendingModeration,
          completedTopics: stats.completedTopics,
          totalPosts: stats.totalPosts,
          approvedPosts: stats.approvedPosts,
          rejectedPosts: stats.rejectedPosts,
          draftPosts: stats.draftPosts,
        }}
        platformData={platformData}
        recentTopics={stats.recentTopics}
      />
    </MainLayout>
  );
}
