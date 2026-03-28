import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonParse } from "@/lib/json";
import { retryJob, completeJob, failJob } from "@/lib/agent-jobs";
import { researchTopic } from "@/lib/services/research";
import { generatePostsForTopic, regeneratePost } from "@/lib/services/post-generator";
import { generateContentPlan } from "@/lib/services/content-plan";

// GET /api/jobs/[id] - get job by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const job = await prisma.agentJob.findUnique({
      where: { id },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    return NextResponse.json(job);
  } catch (error) {
    console.error("Error fetching job:", error);
    return NextResponse.json(
      { error: "Failed to fetch job" },
      { status: 500 }
    );
  }
}

// POST /api/jobs/[id] - действия с задачей (retry)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { action } = body;

    if (action === "retry") {
      const success = await retryJob(id);

      if (!success) {
        return NextResponse.json(
          { error: "Cannot retry: max attempts reached or job not found" },
          { status: 400 }
        );
      }

      const updatedJob = await prisma.agentJob.findUnique({ where: { id } });
      if (!updatedJob) {
        return NextResponse.json({ error: "Job not found" }, { status: 500 });
      }

      // Re-run the job action in background
      const payload = jsonParse<Record<string, unknown>>(updatedJob.payload, {});
      const correlationId = updatedJob.correlationId;

      setImmediate(async () => {
        try {
          switch (updatedJob.action) {
            case "generate_content_plan": {
              const result = await generateContentPlan(
                payload.month as number,
                payload.year as number
              );
              await completeJob(correlationId, result);
              break;
            }
            case "topic_approved": {
              const topicId = updatedJob.topicId!;
              const researchResult = await researchTopic(topicId);
              const postsResult = await generatePostsForTopic(topicId);
              await completeJob(correlationId, { research: researchResult, posts: postsResult });
              break;
            }
            case "generate_posts": {
              const result = await generatePostsForTopic(updatedJob.topicId!);
              await completeJob(correlationId, result);
              break;
            }
            case "regenerate_post": {
              const result = await regeneratePost(updatedJob.postId!);
              await completeJob(correlationId, result);
              break;
            }
            default:
              await failJob(correlationId, `Unknown action: ${updatedJob.action}`);
          }
        } catch (error) {
          console.error(`[Job Retry] Error:`, error);
          await failJob(correlationId, (error as Error).message);
        }
      });

      return NextResponse.json({ success: true, job: updatedJob });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("Error processing job action:", error);
    return NextResponse.json(
      { error: "Failed to process action" },
      { status: 500 }
    );
  }
}
