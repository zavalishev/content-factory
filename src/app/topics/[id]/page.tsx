import { MainLayout } from "@/components/layout/main-layout";
import { prisma } from "@/lib/prisma";
import { jsonParse } from "@/lib/json";
import { PLATFORM_CONFIG } from "@/lib/constants";
import { notFound } from "next/navigation";
import { TopicDetailClient } from "./topic-detail-client";

export const dynamic = "force-dynamic";

async function getTopic(id: number) {
  const topic = await prisma.contentPlan.findUnique({
    where: { id },
    include: {
      rawMaterial: true,
      publishedContents: {
        orderBy: { platform: "asc" },
      },
    },
  });

  if (!topic) return null;

  return {
    id: topic.id,
    topicTitle: topic.topicTitle,
    planDate: topic.planDate.toISOString(),
    direction: topic.direction,
    contentType: topic.contentType,
    targetAudience: topic.targetAudience,
    seasonRelevance: topic.seasonRelevance,
    whyImportant: topic.whyImportant,
    keyPoints: jsonParse<string[] | null>(topic.keyPoints, null),
    generationStatus: topic.generationStatus,
    researchStatus: topic.researchStatus,
    rawMaterial: topic.rawMaterial
      ? {
          rawContent: topic.rawMaterial.rawContent,
          sourceUrl: topic.rawMaterial.sourceUrl,
        }
      : null,
    posts: topic.publishedContents.map((p) => ({
      id: p.id,
      platform: p.platform,
      postBody: p.postBody,
      charCount: p.charCount,
      status: p.status,
      hashtags: jsonParse<string[] | null>(p.hashtags, null),
      errorMessage: p.errorMessage,
      retryCount: p.retryCount,
    })),
  };
}

export default async function TopicDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const topic = await getTopic(parseInt(id));

  if (!topic) {
    notFound();
  }

  const platforms = Object.entries(PLATFORM_CONFIG).map(([key, config]) => ({
    key,
    name: config.name,
    color: config.color,
    maxChars: config.maxChars,
    hashtagsSupported: config.hashtagsSupported,
  }));

  return (
    <MainLayout>
      <TopicDetailClient topic={topic} platforms={platforms} />
    </MainLayout>
  );
}
