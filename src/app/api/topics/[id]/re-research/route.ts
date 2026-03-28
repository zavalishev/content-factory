import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { researchTopic } from "@/lib/services/research";
import { generatePostsForTopic } from "@/lib/services/post-generator";
import { createAgentJob, completeJob, failJob } from "@/lib/agent-jobs";

// POST /api/topics/[id]/re-research - Restart research for a topic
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

    if (topic.status !== "approved" && topic.status !== "pending") {
      return NextResponse.json(
        { error: "Topic must be approved or pending to re-research" },
        { status: 400 }
      );
    }

    // Reset post statuses
    await prisma.publishedContent.updateMany({
      where: { contentPlanId: topicId },
      data: {
        status: "pending",
        postBody: "",
        errorMessage: null,
        retryCount: 0,
      },
    });

    const { job } = await createAgentJob({
      action: "topic_approved",
      payload: { topicId, action: "re-research" },
      timeoutMinutes: 10,
      topicId,
    });

    // Research + regenerate posts in background
    setImmediate(async () => {
      try {
        const researchResult = await researchTopic(topicId);
        console.log(`[Re-Research] Complete for topic ${topicId}`);

        const postsResult = await generatePostsForTopic(topicId);
        console.log(`[Re-Research] Regenerated ${postsResult.postsCreated} posts`);

        await completeJob(job.correlationId, { research: researchResult, posts: postsResult });
      } catch (error) {
        console.error(`[Re-Research] Error for topic ${topicId}:`, error);
        await failJob(job.correlationId, (error as Error).message);
      }
    });

    return NextResponse.json({
      success: true,
      message: "Research restarted",
      jobId: job.id,
      topicId,
    });
  } catch (error) {
    console.error("[Re-Research] Error:", error);
    return NextResponse.json({ error: "Failed to restart research" }, { status: 500 });
  }
}
