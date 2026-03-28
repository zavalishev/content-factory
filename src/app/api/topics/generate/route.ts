import { NextResponse } from "next/server";
import { generateContentPlan } from "@/lib/services/content-plan";
import { createAgentJob, completeJob, failJob } from "@/lib/agent-jobs";

// POST /api/topics/generate - Generate content plan for a month
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { month, year } = body;

    if (!month || !year) {
      return NextResponse.json(
        { error: "Month and year are required" },
        { status: 400 }
      );
    }

    // Create tracking job
    const { job } = await createAgentJob({
      action: "generate_content_plan",
      payload: { month, year },
      timeoutMinutes: 10,
    });

    // Run in background (fire-and-forget)
    setImmediate(async () => {
      try {
        const result = await generateContentPlan(month, year);
        await completeJob(job.correlationId, result);
        console.log(
          `[Content Plan] Created ${result.topicsCreated} topics for ${month}/${year}`
        );
      } catch (error) {
        console.error("[Content Plan] Error:", error);
        await failJob(job.correlationId, (error as Error).message);
      }
    });

    return NextResponse.json({
      success: true,
      message: `Content plan generation started for ${month}/${year}`,
      jobId: job.id,
      correlationId: job.correlationId,
    });
  } catch (error) {
    console.error("Error generating content plan:", error);
    return NextResponse.json(
      { error: "Failed to generate content plan" },
      { status: 500 }
    );
  }
}
