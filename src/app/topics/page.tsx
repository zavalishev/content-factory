import { MainLayout } from "@/components/layout/main-layout";
import { prisma } from "@/lib/prisma";
import { jsonParse } from "@/lib/json";
import { TopicsClient } from "./topics-client";

export const dynamic = "force-dynamic";

async function getTopics(searchParams: { month?: string; status?: string; direction?: string }) {
  const where: Record<string, unknown> = {};

  if (searchParams.month) {
    const [year, month] = searchParams.month.split("-").map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    where.planDate = {
      gte: startDate,
      lte: endDate,
    };
  }

  // Фильтр по статусу: если не указан, исключаем replaced топики
  if (searchParams.status) {
    where.status = searchParams.status;
  } else {
    where.status = { not: "replaced" };
  }

  if (searchParams.direction) {
    where.direction = searchParams.direction;
  }

  const topics = await prisma.contentPlan.findMany({
    where,
    orderBy: { planDate: "desc" },
    include: {
      _count: {
        select: { publishedContents: true },
      },
      publishedContents: {
        select: {
          status: true,
        },
      },
    },
    take: 100,
  });

  return topics.map((t) => ({
    id: t.id,
    planDate: t.planDate.toISOString(),
    topicTitle: t.topicTitle,
    direction: t.direction,
    contentType: t.contentType,
    whyImportant: t.whyImportant,
    keyPoints: jsonParse<string[] | null>(t.keyPoints, null),
    status: t.status,
    researchStatus: t.researchStatus,
    generationStatus: t.generationStatus,
    totalPosts: t._count.publishedContents,
    approvedPosts: t.publishedContents.filter((p) => p.status === "approved").length,
    draftPosts: t.publishedContents.filter((p) => p.status === "draft").length,
    rejectedPosts: t.publishedContents.filter((p) => p.status === "rejected").length,
  }));
}

async function getFilters() {
  const [months, directions] = await Promise.all([
    prisma.contentPlan.findMany({
      select: { planMonth: true },
      distinct: ["planMonth"],
      orderBy: { planMonth: "desc" },
    }),
    prisma.contentPlan.findMany({
      select: { direction: true },
      distinct: ["direction"],
    }),
  ]);

  return {
    months: months.map((m) => {
      const date = new Date(m.planMonth);
      return {
        value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        label: date.toLocaleDateString("ru-RU", { month: "long", year: "numeric" }),
      };
    }),
    directions: directions.map((d) => d.direction),
  };
}

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; status?: string; direction?: string }>;
}) {
  const params = await searchParams;
  const [topics, filters] = await Promise.all([getTopics(params), getFilters()]);

  return (
    <MainLayout>
      <TopicsClient
        topics={topics}
        filters={filters}
        currentFilters={params}
      />
    </MainLayout>
  );
}
