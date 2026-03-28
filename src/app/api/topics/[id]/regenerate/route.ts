import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadPrompt } from "@/lib/prompts/loader";
import { generateChat, parseJsonResponse } from "@/lib/ai/openai";
import { ContentPlanTopic } from "@/lib/ai/structured-output";
import { createAgentJob, completeJob, failJob } from "@/lib/agent-jobs";
import { jsonStringify } from "@/lib/json";

// POST /api/topics/[id]/regenerate - Request a replacement topic
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const topicId = parseInt(id);

    const topic = await prisma.contentPlan.findUnique({
      where: { id: topicId },
    });

    if (!topic) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    // Get existing topics to avoid duplicates
    const existingTopics = await prisma.contentPlan.findMany({
      where: {
        planMonth: topic.planMonth,
        id: { not: topicId },
        status: { notIn: ["replaced"] },
      },
      select: { topicTitle: true, direction: true },
    });

    // Mark current topic as replaced and clear dayNumber to free unique constraint
    await prisma.contentPlan.update({
      where: { id: topicId },
      data: {
        status: "replaced",
        dayNumber: null,
        moderatorComment: "Replaced by user request",
      },
    });

    const { job } = await createAgentJob({
      action: "regenerate_topic",
      payload: { originalTopicId: topicId },
      timeoutMinutes: 5,
      topicId,
    });

    // Generate replacement in background
    setImmediate(async () => {
      try {
        const systemPrompt = await loadPrompt("content-plan.system");

        const existingList = existingTopics
          .map((t) => `- "${t.topicTitle}" [${t.direction}]`)
          .join("\n");

        const userPrompt = `Создай 1 новый топик на дату ${topic.planDate.toISOString().split("T")[0]} (день ${topic.dayNumber}).

Старый топик (заменить): "${topic.topicTitle}" [${topic.direction}]

УЖЕ СУЩЕСТВУЮЩИЕ ТОПИКИ (НЕ дублировать):
${existingList}

Верни JSON: { "plan_month": "${topic.planMonth.toISOString().split("T")[0]}", "topics": [{ ... }] }`;

        const result = await generateChat({
          systemPrompt,
          userPrompt,
          jsonMode: true,
        });

        const parsed = parseJsonResponse<{ topics: ContentPlanTopic[] }>(result.content);
        const newTopic = parsed.topics[0];

        if (!newTopic) throw new Error("No topic in response");

        const created = await prisma.contentPlan.create({
          data: {
            planMonth: topic.planMonth,
            planDate: new Date(newTopic.plan_date),
            dayNumber: newTopic.day_number || topic.dayNumber,
            topicTitle: newTopic.topic_title,
            direction: newTopic.direction,
            contentType: newTopic.content_type,
            targetAudience: newTopic.target_audience,
            whyImportant: newTopic.why_important,
            keyPoints: jsonStringify(newTopic.key_points),
            seasonRelevance: newTopic.season_relevance,
            priority: newTopic.priority,
            status: "pending",
            researchStatus: "pending",
            generationStatus: "pending",
            processingStatus: "pending",
          },
        });

        await completeJob(job.correlationId, { newTopicId: created.id, title: created.topicTitle });
        console.log(`[Regenerate Topic] Created replacement: "${created.topicTitle}"`);
      } catch (error) {
        console.error(`[Regenerate Topic] Error:`, error);
        await failJob(job.correlationId, (error as Error).message);
      }
    });

    return NextResponse.json({
      success: true,
      message: "Replacement topic generation started.",
      jobId: job.id,
    });
  } catch (error) {
    console.error("Error regenerating topic:", error);
    return NextResponse.json({ error: "Failed to regenerate topic" }, { status: 500 });
  }
}
