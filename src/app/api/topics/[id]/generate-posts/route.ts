import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generatePostsForTopic } from "@/lib/services/post-generator";
import { createAgentJob, completeJob, failJob } from "@/lib/agent-jobs";

// POST /api/topics/[id]/generate-posts - Generate posts for approved topic
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const topicId = parseInt(id);

    const topic = await prisma.contentPlan.findUnique({
      where: { id: topicId },
      include: { rawMaterial: true },
    });

    if (!topic) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    if (!topic.rawMaterialId || !topic.rawMaterial) {
      return NextResponse.json(
        { error: "Research not completed. Please approve topic first." },
        { status: 400 }
      );
    }

    const { job } = await createAgentJob({
      action: "generate_posts",
      payload: { topicId },
      timeoutMinutes: 10,
      topicId,
    });

    // Generate in background
    setImmediate(async () => {
      try {
        const result = await generatePostsForTopic(topicId);
        await completeJob(job.correlationId, result);
        console.log(`[Generate Posts] Created ${result.postsCreated} posts for topic ${topicId}`);
      } catch (error) {
        console.error(`[Generate Posts] Error for topic ${topicId}:`, error);
        await failJob(job.correlationId, (error as Error).message);
      }
    });

    return NextResponse.json({
      success: true,
      message: "Post generation started for all platforms",
      jobId: job.id,
    });
  } catch (error) {
    console.error("[Generate Posts] Error:", error);
    return NextResponse.json({ error: "Failed to start post generation" }, { status: 500 });
  }
}
