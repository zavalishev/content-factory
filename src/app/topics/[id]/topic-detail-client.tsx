"use client";

import Link from "next/link";
import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  FileText,
  Calendar,
  FolderOpen,
  Target,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Clock,
  ChevronDown,
  ChevronUp,
  Loader2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PostCard } from "@/components/posts/post-card";
import { Button } from "@/components/ui/button";

interface Topic {
  id: number;
  topicTitle: string;
  planDate: string;
  direction: string;
  contentType: string;
  targetAudience: string | null;
  seasonRelevance: string | null;
  whyImportant: string | null;
  keyPoints: string[] | null;
  generationStatus: string | null;
  researchStatus: string | null;
  rawMaterial: {
    rawContent: string;
    sourceUrl: string | null;
  } | null;
  posts: {
    id: number;
    platform: string;
    postBody: string;
    charCount: number | null;
    status: string | null;
    hashtags: string[] | null;
    errorMessage: string | null;
    retryCount: number | null;
  }[];
}

interface Platform {
  key: string;
  name: string;
  color: string;
  maxChars: number;
  hashtagsSupported: boolean;
}

interface TopicDetailClientProps {
  topic: Topic;
  platforms: Platform[];
}

const containerVariants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
};

export function TopicDetailClient({ topic, platforms }: TopicDetailClientProps) {
  const router = useRouter();
  const [posts, setPosts] = useState(topic.posts);
  const [isResearchExpanded, setIsResearchExpanded] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isReResearching, setIsReResearching] = useState(false);

  // Sync posts when server data updates (e.g. after router.refresh polling)
  const postsJson = JSON.stringify(topic.posts);
  useEffect(() => {
    setPosts(JSON.parse(postsJson));
  }, [postsJson]);

  const handlePostUpdate = useCallback((postId: number, updates: Partial<typeof topic.posts[0]>) => {
    setPosts(currentPosts =>
      currentPosts.map(p =>
        p.id === postId ? { ...p, ...updates } : p
      )
    );
  }, []);

  // Smart polling: poll every 3s while research or posts are generating
  const isResearchInProgress = topic.researchStatus === "in_progress";
  const hasActiveGeneration = posts.some(
    (p) => p.status === "generating" || p.status === "pending"
  );

  useEffect(() => {
    if (!isResearchInProgress && !hasActiveGeneration) return;

    const interval = setInterval(() => {
      router.refresh();
    }, 3000);

    return () => clearInterval(interval);
  }, [isResearchInProgress, hasActiveGeneration, router]);

  // Update posts when topic prop changes (from refresh)
  useEffect(() => {
    setPosts(topic.posts);
  }, [topic.posts]);

  // Ручной retry генерации постов
  const handleRetryGeneration = async () => {
    if (!topic.rawMaterial) {
      alert("Сначала нужно выполнить research");
      return;
    }

    setIsRetrying(true);
    try {
      const response = await fetch(`/api/topics/${topic.id}/generate-posts`, {
        method: "POST",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate posts");
      }

      router.refresh();
    } catch (error) {
      console.error("Error generating posts:", error);
      alert(error instanceof Error ? error.message : "Ошибка при генерации постов");
    } finally {
      setIsRetrying(false);
    }
  };

  // Переделать research
  const handleReResearch = async () => {
    if (!confirm("Запустить новый research? Старые посты будут сброшены.")) {
      return;
    }

    setIsReResearching(true);
    try {
      const response = await fetch(`/api/topics/${topic.id}/re-research`, {
        method: "POST",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to restart research");
      }

      router.refresh();
    } catch (error) {
      console.error("Error restarting research:", error);
      alert(error instanceof Error ? error.message : "Ошибка при перезапуске research");
    } finally {
      setIsReResearching(false);
    }
  };

  const postsByPlatform = Object.fromEntries(posts.map((p) => [p.platform, p]));

  const approvedCount = posts.filter((p) => p.status === "approved").length;
  const totalCount = posts.length;

  // Показываем кнопку retry если:
  // - Research готов
  // - И (нет постов ИЛИ все посты failed)
  const hasResearch = !!topic.rawMaterial;
  const hasPosts = posts.length > 0;
  const allFailed = hasPosts && posts.every((p) => p.status === "failed");
  const noPosts = !hasPosts;
  const showRetryButton = hasResearch && (noPosts || allFailed);

  // DEBUG
  if (typeof window !== "undefined") {
    console.log("[TopicDetail] Debug:", {
      hasResearch,
      hasPosts,
      noPosts,
      allFailed,
      showRetryButton,
      postsCount: posts.length,
    });
  }

  // Count pending posts for progress indicator
  const pendingCount = posts.filter((p) => p.status === "pending").length;

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={containerVariants}
      className="space-y-6"
    >
      {/* Progress Banner */}
      {(isResearchInProgress || hasActiveGeneration) && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-xl p-4 border border-primary/30 bg-primary/5"
        >
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                {isResearchInProgress
                  ? "Выполняется research..."
                  : `Генерация постов... (${pendingCount} из ${posts.length})`}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Страница обновится автоматически
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Header */}
      <motion.div variants={itemVariants}>
        <Link
          href="/topics"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Назад к топикам
        </Link>

        <div className="glass rounded-2xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-foreground mb-3">{topic.topicTitle}</h1>

              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  {formatDate(topic.planDate)}
                </span>
                <span className="text-border">|</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-secondary text-muted-foreground">
                  <FolderOpen className="w-4 h-4" />
                  {topic.direction}
                </span>
                <span className="text-border">|</span>
                <StatusBadge status={topic.generationStatus} />
              </div>
            </div>

            <div className="flex items-center gap-4">
              {/* Кнопка переделать research */}
              <Button
                onClick={handleReResearch}
                disabled={isReResearching || isResearchInProgress || hasActiveGeneration}
                variant="outline"
                className="gap-2"
              >
                {isReResearching || isResearchInProgress ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Research...
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    Переделать ресерч
                  </>
                )}
              </Button>

              {/* Кнопка генерации постов */}
              {hasResearch && (
                <Button
                  onClick={handleRetryGeneration}
                  disabled={isRetrying || isResearchInProgress || hasActiveGeneration}
                  variant="outline"
                  className="gap-2"
                >
                  {isRetrying || hasActiveGeneration ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Генерация...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      Генерировать посты
                    </>
                  )}
                </Button>
              )}
              <div className="text-center p-4 rounded-xl bg-secondary/50">
                <p className="text-3xl font-bold gradient-text">{approvedCount}/{totalCount}</p>
                <p className="text-xs text-muted-foreground mt-1">Одобрено</p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Research Panel */}
        <motion.div variants={itemVariants} className="lg:col-span-1">
          <div className="glass rounded-2xl p-6 sticky top-6 space-y-6">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <h2 className="font-semibold text-foreground">Research</h2>
            </div>

            {topic.rawMaterial ? (
              <div className="space-y-4">
                <div
                  className={cn(
                    "text-sm text-muted-foreground whitespace-pre-wrap pr-2 leading-relaxed overflow-y-auto transition-all duration-300",
                    isResearchExpanded ? "max-h-[70vh]" : "max-h-48"
                  )}
                >
                  {topic.rawMaterial.rawContent}
                </div>

                {topic.rawMaterial.rawContent.length > 500 && (
                  <button
                    onClick={() => setIsResearchExpanded(!isResearchExpanded)}
                    className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors"
                  >
                    {isResearchExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Свернуть
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" />
                        Развернуть
                      </>
                    )}
                  </button>
                )}

                {topic.rawMaterial.sourceUrl && (
                  <div className="pt-4 border-t border-border">
                    <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      Источники
                    </p>
                    <div className="text-xs text-primary break-all space-y-1">
                      {topic.rawMaterial.sourceUrl.split("\n").map((url, i) => (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block hover:underline"
                        >
                          {url}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">Research не выполнен</p>
              </div>
            )}

            {/* Topic Info */}
            <div className="pt-6 border-t border-border space-y-4">
              <InfoItem
                icon={<Sparkles className="w-4 h-4" />}
                label="Тип контента"
                value={topic.contentType}
              />
              <InfoItem
                icon={<Target className="w-4 h-4" />}
                label="Целевая аудитория"
                value={topic.targetAudience || "—"}
              />
              <InfoItem
                icon={<Calendar className="w-4 h-4" />}
                label="Сезонность"
                value={topic.seasonRelevance || "—"}
              />
              {topic.whyImportant && (
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Почему важно</p>
                  <p className="text-sm text-foreground">{topic.whyImportant}</p>
                </div>
              )}
              {topic.keyPoints && topic.keyPoints.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Ключевые тезисы</p>
                  <ul className="space-y-1.5">
                    {topic.keyPoints.map((point, i) => (
                      <li key={i} className="text-sm text-foreground flex gap-2">
                        <span className="text-primary mt-0.5 shrink-0">•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Posts Grid */}
        <motion.div variants={containerVariants} className="lg:col-span-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {platforms.map((platform, index) => {
              const post = postsByPlatform[platform.key];
              return (
                <motion.div
                  key={platform.key}
                  variants={itemVariants}
                  transition={{ delay: index * 0.05 }}
                >
                  <PostCard
                    platform={platform.key}
                    config={platform}
                    post={post}
                    topicId={topic.id}
                    onUpdate={handlePostUpdate}
                  />
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="text-muted-foreground mt-0.5">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; icon: React.ElementType; className: string }> = {
    pending: {
      label: "Ожидает",
      icon: Clock,
      className: "bg-warning/20 text-warning border-warning/30",
    },
    completed: {
      label: "Готов",
      icon: CheckCircle2,
      className: "bg-success/20 text-success border-success/30",
    },
  };

  const { label, icon: Icon, className } = config[status] || config.pending;

  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border", className)}>
      <Icon className="w-3.5 h-3.5" />
      {label}
    </span>
  );
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
