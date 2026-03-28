import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { researchTopic } from "@/lib/services/research";
import { generatePostsForTopic } from "@/lib/services/post-generator";
import { createAgentJob, completeJob, failJob } from "@/lib/agent-jobs";

// POST /api/topics/[id]/approve - Approve topic and trigger research + post generation
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const topicId = parseInt(id);

    const topic = await prisma.contentPlan.update({
      where: { id: topicId },
      data: {
        status: "approved",
        approvedAt: new Date(),
      },
    });

    const { job } = await createAgentJob({
      action: "topic_approved",
      payload: { topicId: topic.id, topicTitle: topic.topicTitle },
      timeoutMinutes: 10,
      topicId: topic.id,
    });

    // Research + post generation in background
    setImmediate(async () => {
      try {
        const researchResult = await researchTopic(topicId);
        console.log(`[Approve] Research complete for topic ${topicId}`);

        const postsResult = await generatePostsForTopic(topicId);
        console.log(`[Approve] Generated ${postsResult.postsCreated} posts`);

        await completeJob(job.correlationId, { research: researchResult, posts: postsResult });
      } catch (error) {
        console.error(`[Approve] Error for topic ${topicId}:`, error);
        await failJob(job.correlationId, (error as Error).message);
      }
    });

    return NextResponse.json({
      success: true,
      topic,
      jobId: job.id,
      message: "Topic approved. Research and post generation started.",
    });
  } catch (error) {
    console.error("Error approving topic:", error);
    return NextResponse.json({ error: "Failed to approve topic" }, { status: 500 });
  }
}
