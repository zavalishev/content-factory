"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  Calendar,
  FolderOpen,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  Check,
  RefreshCw,
  Loader2,
  AlertCircle,
  CalendarPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Topic {
  id: number;
  planDate: string;
  topicTitle: string;
  direction: string;
  contentType: string;
  whyImportant: string | null;
  keyPoints: string[] | null;
  status: string;
  generationStatus: string;
  researchStatus: string;
  totalPosts: number;
  approvedPosts: number;
  draftPosts: number;
  rejectedPosts: number;
}

interface Filters {
  months: { value: string; label: string }[];
  directions: string[];
}

interface TopicsClientProps {
  topics: Topic[];
  filters: Filters;
  currentFilters: { month?: string; status?: string; direction?: string };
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

export function TopicsClient({ topics: initialTopics, filters, currentFilters }: TopicsClientProps) {
  const router = useRouter();
  const [topics, setTopics] = useState(initialTopics);
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [regeneratingTopicId, setRegeneratingTopicId] = useState<number | null>(null);

  useEffect(() => {
    setTopics(initialTopics);
  }, [initialTopics]);
  const [search, setSearch] = useState("");
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  async function handleGenerateContentPlan(month: number, year: number) {
    setIsGenerating(true);
    setShowMonthPicker(false);
    try {
      const res = await fetch("/api/topics/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, year }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.jobId) {
          // Poll job status until completed
          for (let i = 0; i < 60; i++) {
            await new Promise((r) => setTimeout(r, 3000));
            try {
              const jobRes = await fetch(`/api/jobs/${data.jobId}`);
              if (jobRes.ok) {
                const job = await jobRes.json();
                if (job.status === "completed" || job.status === "failed") break;
              }
            } catch {
              // continue polling
            }
          }
        }
        router.refresh();
      }
    } finally {
      setIsGenerating(false);
    }
  }

  // Get next month for generation
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  const filteredTopics = topics.filter((topic) =>
    topic.topicTitle.toLowerCase().includes(search.toLowerCase())
  );

  // Count topics needing moderation
  const pendingCount = topics.filter((t) => t.status === "pending").length;

  function handleFilterChange(key: string, value: string) {
    const params = new URLSearchParams();
    const newFilters = { ...currentFilters, [key]: value };

    Object.entries(newFilters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });

    router.push(`/topics?${params.toString()}`);
  }

  function clearFilters() {
    router.push("/topics");
  }

  async function handleTopicAction(topicId: number, action: "approve" | "reject" | "regenerate") {
    setLoadingAction(`${topicId}-${action}`);

    // Optimistic update
    if (action === "approve") {
      setTopics(current =>
        current.map(t =>
          t.id === topicId ? { ...t, status: "approved" } : t
        )
      );
    } else if (action === "regenerate") {
      // Mark as regenerating (keep topic visible but grayed out)
      setRegeneratingTopicId(topicId);
    }

    try {
      const res = await fetch(`/api/topics/${topicId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        // Revert on error
        setRegeneratingTopicId(null);
        router.refresh();
        return;
      }

      // For regenerate action, poll for the new topic
      if (action === "regenerate") {
        const data = await res.json();

        // Poll for new topic (max 60 attempts = 3 minutes)
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => setTimeout(r, 3000)); // Wait 3 seconds

          try {
            // Fetch all topics to find the new one
            const topicsRes = await fetch(window.location.href);
            const html = await topicsRes.text();

            // Trigger a refresh to get new data
            router.refresh();

            // Check if we should stop polling
            // The new topic will appear and old one will be gone on refresh
            if (i > 10) { // After 30 seconds, assume it worked
              setRegeneratingTopicId(null);
              setLoadingAction(null);
              break;
            }
          } catch {
            // Continue polling
          }
        }

        // Final cleanup
        setRegeneratingTopicId(null);
      }
    } finally {
      if (action !== "regenerate") {
        setLoadingAction(null);
      }
    }
  }

  const hasActiveFilters = currentFilters.month || currentFilters.status || currentFilters.direction;

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={containerVariants}
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Топики</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {filteredTopics.length} топиков
            {pendingCount > 0 && (
              <span className="ml-2 text-warning">
                • {pendingCount} ожидают
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Generate Plan Button */}
          <div className="relative flex-1 sm:flex-none">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowMonthPicker(!showMonthPicker)}
              disabled={isGenerating}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-medium text-sm hover:opacity-90 disabled:opacity-50 transition-all shadow-lg shadow-primary/25"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="hidden sm:inline">Генерация...</span>
                </>
              ) : (
                <>
                  <CalendarPlus className="w-4 h-4" />
                  <span className="hidden sm:inline">Сгенерировать план</span>
                  <span className="sm:hidden">Создать</span>
                </>
              )}
            </motion.button>
            {showMonthPicker && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="absolute right-0 mt-2 w-48 glass rounded-xl p-2 z-10 shadow-xl"
              >
                <button
                  onClick={() => handleGenerateContentPlan(nextMonth.getMonth() + 1, nextMonth.getFullYear())}
                  className="w-full text-left px-4 py-2.5 rounded-lg hover:bg-secondary/50 transition-colors text-sm"
                >
                  {nextMonth.toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}
                </button>
                <button
                  onClick={() => {
                    const monthAfter = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 1);
                    handleGenerateContentPlan(monthAfter.getMonth() + 1, monthAfter.getFullYear());
                  }}
                  className="w-full text-left px-4 py-2.5 rounded-lg hover:bg-secondary/50 transition-colors text-sm"
                >
                  {new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 1).toLocaleDateString("ru-RU", { month: "long", year: "numeric" })}
                </button>
              </motion.div>
            )}
          </div>

          {/* View Mode Toggle - Desktop only */}
          <div className="hidden sm:flex items-center gap-1">
            <button
              onClick={() => setViewMode("list")}
              className={cn(
                "p-2 rounded-lg transition-colors",
                viewMode === "list" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="w-5 h-5" />
            </button>
            <button
              onClick={() => setViewMode("grid")}
              className={cn(
                "p-2 rounded-lg transition-colors",
                viewMode === "grid" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"
              )}
            >
              <LayoutGrid className="w-5 h-5" />
            </button>
          </div>
        </div>
      </motion.div>

      {/* Pending Moderation Alert */}
      {pendingCount > 0 && (
        <motion.div
          variants={itemVariants}
          className="glass rounded-2xl p-3 sm:p-4 border-l-4 border-warning flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-warning/20">
              <AlertCircle className="w-5 h-5 text-warning" />
            </div>
            <div className="flex-1 sm:flex-none">
              <p className="font-medium text-foreground text-sm sm:text-base">Требуется модерация</p>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {pendingCount} топиков ожидают одобрения
              </p>
            </div>
          </div>
          <button
            onClick={() => handleFilterChange("status", "pending")}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-warning text-warning-foreground font-medium text-sm hover:bg-warning/90 transition-colors"
          >
            Показать
          </button>
        </motion.div>
      )}

      {/* Filters */}
      <motion.div variants={itemVariants} className="glass rounded-2xl p-3 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:gap-4 sm:items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-0 sm:min-w-[200px] sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Поиск..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm"
            />
          </div>

          {/* Filters Row */}
          <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap sm:items-center">
            <div className="hidden sm:flex items-center gap-2 text-muted-foreground">
              <Filter className="w-4 h-4" />
            </div>

            {/* Month filter */}
            <select
              value={currentFilters.month || ""}
              onChange={(e) => handleFilterChange("month", e.target.value)}
              className="flex-shrink-0 px-3 sm:px-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all cursor-pointer"
            >
              <option value="">Месяц</option>
              {filters.months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            {/* Status filter */}
            <select
              value={currentFilters.status || ""}
              onChange={(e) => handleFilterChange("status", e.target.value)}
              className="flex-shrink-0 px-3 sm:px-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all cursor-pointer"
            >
              <option value="">Статус</option>
              <option value="pending">Ожидает</option>
              <option value="approved">Одобрен</option>
            </select>

            {/* Direction filter */}
            <select
              value={currentFilters.direction || ""}
              onChange={(e) => handleFilterChange("direction", e.target.value)}
              className="flex-shrink-0 px-3 sm:px-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all cursor-pointer"
            >
              <option value="">Направление</option>
              {filters.directions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex-shrink-0 px-3 sm:px-4 py-2.5 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all text-sm"
              >
                Сброс
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Topics - Table on desktop when list mode, cards on mobile always */}
      {viewMode === "list" && (
        <motion.div variants={itemVariants} className="hidden sm:block glass rounded-2xl overflow-hidden">
          <table className="w-full">
            <thead className="border-b border-border">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Дата
                  </div>
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Топик
                </th>
                <th className="px-6 py-4 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Направление
                </th>
                <th className="px-6 py-4 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Действия
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredTopics.map((topic, index) => {
                const isRegenerating = regeneratingTopicId === topic.id;
                return (
                  <motion.tr
                    key={topic.id}
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity: isRegenerating ? 0.4 : 1,
                      scale: isRegenerating ? 0.98 : 1,
                    }}
                    transition={{ delay: index * 0.02 }}
                    className={cn(
                      "hover:bg-secondary/30 transition-colors group",
                      isRegenerating && "pointer-events-none"
                    )}
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                      {formatDate(topic.planDate)}
                    </td>
                    <td className="px-6 py-4">
                      <div className={cn(
                        "text-sm font-medium text-foreground",
                        isRegenerating && "line-through opacity-50"
                      )}>
                        {topic.topicTitle}
                        {isRegenerating && (
                          <span className="ml-2 text-xs text-warning animate-pulse">
                            Генерируется новый...
                          </span>
                        )}
                      </div>
                      {topic.whyImportant && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {topic.whyImportant}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-xs text-muted-foreground px-2 py-1 rounded-lg bg-secondary/50">
                        {topic.direction}
                      </span>
                    </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="flex items-center gap-2">
                      {topic.status === "approved" ? (
                        <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-success/20 text-success border border-success/30">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Одобрено
                        </span>
                      ) : (
                        <>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handleTopicAction(topic.id, "approve")}
                            disabled={loadingAction !== null}
                            className="p-2 rounded-lg bg-success text-white hover:bg-success/90 disabled:opacity-50 transition-colors"
                            title="Одобрить"
                          >
                            {loadingAction === `${topic.id}-approve` ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Check className="w-4 h-4" />
                            )}
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => handleTopicAction(topic.id, "regenerate")}
                            disabled={loadingAction !== null}
                            className="p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50 disabled:opacity-50 transition-colors"
                            title="Перегенерировать"
                          >
                            {loadingAction === `${topic.id}-regenerate` ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <RefreshCw className="w-4 h-4" />
                            )}
                          </motion.button>
                        </>
                      )}
                    </div>
                  </td>
                </motion.tr>
              );
              })}
              {filteredTopics.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-16 text-center">
                    <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground">Топики не найдены</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </motion.div>
      )}

      {/* Cards - Always on mobile, or on desktop when grid mode */}
      <motion.div
        variants={containerVariants}
        className={cn(
          "grid grid-cols-1 gap-3 sm:gap-4",
          viewMode === "list" ? "sm:hidden" : "sm:grid-cols-2 lg:grid-cols-3"
        )}
      >
        {filteredTopics.map((topic, index) => (
          <motion.div
            key={topic.id}
            variants={itemVariants}
            transition={{ delay: index * 0.02 }}
          >
            <TopicCard
              topic={topic}
              onAction={handleTopicAction}
              loadingAction={loadingAction}
              isRegenerating={regeneratingTopicId === topic.id}
            />
          </motion.div>
        ))}
        {filteredTopics.length === 0 && (
          <div className="col-span-full text-center py-16">
            <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">Топики не найдены</p>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

function TopicCard({
  topic,
  onAction,
  loadingAction,
  isRegenerating,
}: {
  topic: Topic;
  onAction: (id: number, action: "approve" | "reject" | "regenerate") => void;
  loadingAction: string | null;
  isRegenerating: boolean;
}) {
  return (
    <motion.div
      whileHover={{ y: isRegenerating ? 0 : -4, transition: { duration: 0.2 } }}
      animate={{
        opacity: isRegenerating ? 0.4 : 1,
        scale: isRegenerating ? 0.98 : 1,
      }}
      className={cn(
        "glass rounded-2xl p-5 h-full flex flex-col",
        isRegenerating && "pointer-events-none"
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs text-muted-foreground">{formatDate(topic.planDate)}</span>
        <span className="text-xs text-muted-foreground px-2 py-1 rounded-lg bg-secondary/50">
          {topic.direction}
        </span>
      </div>

      <h3 className={cn(
        "font-medium text-foreground mb-2 flex-1",
        isRegenerating && "line-through opacity-50"
      )}>
        {topic.topicTitle}
        {isRegenerating && (
          <span className="block text-xs text-warning animate-pulse mt-2">
            Генерируется новый...
          </span>
        )}
      </h3>
      {topic.whyImportant && (
        <p className="text-xs text-muted-foreground mb-4 line-clamp-2">
          {topic.whyImportant}
        </p>
      )}

      <div className="flex items-center justify-center pt-4 border-t border-border">
        {topic.status === "approved" ? (
          <span className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-success/20 text-success border border-success/30">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Одобрено
          </span>
        ) : (
          <div className="flex items-center gap-2">
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onAction(topic.id, "approve")}
              disabled={loadingAction !== null}
              className="p-2 rounded-lg bg-success text-white hover:bg-success/90 disabled:opacity-50"
              title="Одобрить"
            >
              {loadingAction === `${topic.id}-approve` ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onAction(topic.id, "regenerate")}
              disabled={loadingAction !== null}
              className="p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground disabled:opacity-50"
              title="Перегенерировать"
            >
              {loadingAction === `${topic.id}-regenerate` ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
            </motion.button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function formatDate(dateString: string) {
  const date = new Date(dateString);
  return date.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });
}
