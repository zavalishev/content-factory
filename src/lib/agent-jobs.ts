import { prisma } from "./prisma";
import { jsonStringify } from "./json";

export type JobAction =
  | "generate_content_plan"
  | "topic_approved"
  | "regenerate_topic"
  | "generate_posts"
  | "regenerate_post";

export type JobStatus = "pending" | "processing" | "completed" | "failed";

interface CreateJobOptions {
  action: JobAction;
  payload: Record<string, unknown>;
  topicId?: number;
  postId?: number;
  timeoutMinutes?: number;
  maxAttempts?: number;
}

interface JobResult {
  job: {
    id: string;
    correlationId: string;
    status: JobStatus;
  };
}

// Создание новой задачи
export async function createAgentJob(options: CreateJobOptions): Promise<JobResult> {
  const {
    action,
    payload,
    topicId,
    postId,
    timeoutMinutes = 5,
    maxAttempts = 3,
  } = options;

  const correlationId = crypto.randomUUID();
  const timeoutAt = new Date(Date.now() + timeoutMinutes * 60 * 1000);

  const job = await prisma.agentJob.create({
    data: {
      correlationId,
      action,
      status: "processing",
      payload: jsonStringify(payload),
      topicId,
      postId,
      timeoutAt,
      maxAttempts,
      attempts: 1,
    },
  });

  return {
    job: {
      id: job.id,
      correlationId: job.correlationId,
      status: job.status as JobStatus,
    },
  };
}

// Mark job as completed with result
export async function completeJob(
  correlationId: string,
  result: Record<string, unknown>
): Promise<void> {
  await prisma.agentJob.update({
    where: { correlationId },
    data: {
      status: "completed",
      result: jsonStringify(result),
      completedAt: new Date(),
    },
  });
}

// Пометка задачи как неудавшейся
export async function failJob(
  correlationId: string,
  error: string
): Promise<void> {
  await prisma.agentJob.update({
    where: { correlationId },
    data: {
      status: "failed",
      error,
      completedAt: new Date(),
    },
  });
}

// Получение задачи по correlationId
export async function getJobByCorrelationId(correlationId: string) {
  return prisma.agentJob.findUnique({
    where: { correlationId },
  });
}

// Получение активных задач для топика
export async function getActiveJobsForTopic(topicId: number) {
  return prisma.agentJob.findMany({
    where: {
      topicId,
      status: { in: ["pending", "processing"] },
    },
    orderBy: { createdAt: "desc" },
  });
}

// Получение последней задачи для топика по action
export async function getLatestJobForTopic(topicId: number, action: JobAction) {
  return prisma.agentJob.findFirst({
    where: { topicId, action },
    orderBy: { createdAt: "desc" },
  });
}

// Получение зависших задач (для cron)
export async function getTimedOutJobs() {
  return prisma.agentJob.findMany({
    where: {
      status: "processing",
      timeoutAt: { lt: new Date() },
    },
  });
}

// Retry задачи
export async function retryJob(jobId: string): Promise<boolean> {
  const job = await prisma.agentJob.findUnique({
    where: { id: jobId },
  });

  if (!job) return false;
  if (job.attempts >= job.maxAttempts) return false;

  // Генерируем новый correlationId для retry
  const newCorrelationId = crypto.randomUUID();
  const newTimeoutAt = new Date(Date.now() + 5 * 60 * 1000);

  await prisma.agentJob.update({
    where: { id: jobId },
    data: {
      correlationId: newCorrelationId,
      status: "processing",
      attempts: { increment: 1 },
      timeoutAt: newTimeoutAt,
      error: null,
    },
  });

  return true;
}

// Обработка таймаутов (вызывается из cron)
export async function processTimeouts(): Promise<{
  processed: number;
  retried: number;
  failed: number;
}> {
  const timedOutJobs = await getTimedOutJobs();
  let retried = 0;
  let failed = 0;

  for (const job of timedOutJobs) {
    if (job.attempts < job.maxAttempts) {
      // Можно retry
      const success = await retryJob(job.id);
      if (success) {
        retried++;
        // Job retry is handled by /api/jobs/[id] route
      }
    } else {
      // Превышено количество попыток
      await prisma.agentJob.update({
        where: { id: job.id },
        data: {
          status: "failed",
          error: `Timeout after ${job.maxAttempts} attempts`,
          completedAt: new Date(),
        },
      });

      // Обновляем статус связанных сущностей
      if (job.topicId) {
        const action = job.action;
        if (action === "topic_approved" || action === "generate_posts") {
          await prisma.contentPlan.update({
            where: { id: job.topicId },
            data: {
              ...(action === "topic_approved" && { researchStatus: "failed" }),
              ...(action === "generate_posts" && { generationStatus: "failed" }),
            },
          });
        }
      }

      failed++;
    }
  }

  return { processed: timedOutJobs.length, retried, failed };
}

// Получение статистики задач
export async function getJobStats() {
  const [total, pending, processing, completed, failed] = await Promise.all([
    prisma.agentJob.count(),
    prisma.agentJob.count({ where: { status: "pending" } }),
    prisma.agentJob.count({ where: { status: "processing" } }),
    prisma.agentJob.count({ where: { status: "completed" } }),
    prisma.agentJob.count({ where: { status: "failed" } }),
  ]);

  return { total, pending, processing, completed, failed };
}
