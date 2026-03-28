import { NextRequest, NextResponse } from "next/server";
import { processTimeouts } from "@/lib/agent-jobs";

// POST /api/cron/process-timeouts
// Вызывается периодически (cron) для обработки зависших задач
// В Vercel можно настроить через vercel.json или Vercel Cron
// Локально можно вызывать через setInterval или внешний scheduler

export async function POST(request: NextRequest) {
  try {
    // Опциональная проверка секрета для защиты endpoint
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret) {
      const providedSecret = request.headers.get("Authorization");
      if (providedSecret !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const result = await processTimeouts();

    console.log(`[Cron] Processed timeouts:`, result);

    return NextResponse.json({
      success: true,
      ...result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[Cron] Error processing timeouts:", error);
    return NextResponse.json(
      { error: "Failed to process timeouts" },
      { status: 500 }
    );
  }
}

// GET для проверки что endpoint работает
export async function GET() {
  return NextResponse.json({
    status: "ok",
    endpoint: "process-timeouts",
    description: "POST to this endpoint to process timed out jobs",
  });
}
