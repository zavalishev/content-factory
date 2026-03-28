import { MainLayout } from "@/components/layout/main-layout";
import { prisma } from "@/lib/prisma";
import { ArticlesClient } from "./articles-client";

export const dynamic = "force-dynamic";

async function getArticles(searchParams: { month?: string; platform?: string; status?: string }) {
  const where: Record<string, unknown> = {
    status: "approved", // Only show approved topics
  };

  if (searchParams.month) {
    const [year, month] = searchParams.month.split("-").map(Number);
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    where.planDate = {
      gte: startDate,
      lte: endDate,
    };
  }

  const topics = await prisma.contentPlan.findMany({
    where,
    orderBy: { planDate: "desc" },
    include: {
      publishedContents: {
        where: searchParams.platform ? { platform: searchParams.platform } : undefined,
        orderBy: { platform: "asc" },
      },
    },
    take: 100,
  });

  return topics.map((t) => ({
    id: t.id,
    planDate: t.planDate.toISOString(),
    topicTitle: t.topicTitle,
    direction: t.direction,
    researchStatus: t.researchStatus,
    generationStatus: t.generationStatus,
    posts: t.publishedContents.map((p) => ({
      id: p.id,
      platform: p.platform,
      status: p.status,
      charCount: p.charCount,
    })),
  }));
}

async function getFilters() {
  const [months, platforms] = await Promise.all([
    prisma.contentPlan.findMany({
      where: { status: "approved" },
      select: { planMonth: true },
      distinct: ["planMonth"],
      orderBy: { planMonth: "desc" },
    }),
    prisma.publishedContent.findMany({
      select: { platform: true },
      distinct: ["platform"],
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
    platforms: platforms.map((p) => p.platform),
  };
}

export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; platform?: string; status?: string }>;
}) {
  const params = await searchParams;
  const [articles, filters] = await Promise.all([getArticles(params), getFilters()]);

  return (
    <MainLayout>
      <ArticlesClient
        articles={articles}
        filters={filters}
        currentFilters={params}
      />
    </MainLayout>
  );
}
