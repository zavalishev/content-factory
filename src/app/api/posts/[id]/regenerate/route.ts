import { NextResponse } from "next/server";
import { regeneratePost } from "@/lib/services/post-generator";
import { createAgentJob, completeJob, failJob } from "@/lib/agent-jobs";

// POST /api/posts/[id]/regenerate - Regenerate a single post
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const postId = parseInt(id);

  try {
    const { job } = await createAgentJob({
      action: "regenerate_post",
      payload: { postId },
      timeoutMinutes: 5,
      postId,
    });

    // Regenerate in background
    setImmediate(async () => {
      try {
        const result = await regeneratePost(postId);
        await completeJob(job.correlationId, result);
        console.log(`[Regenerate Post] Done: ${result.platform} (post ${postId})`);
      } catch (error) {
        console.error(`[Regenerate Post] Error for post ${postId}:`, error);
        await failJob(job.correlationId, (error as Error).message);
      }
    });

    return NextResponse.json({
      success: true,
      message: "Regeneration started",
      jobId: job.id,
    });
  } catch (error) {
    console.error("Error triggering regeneration:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
