"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Filter,
  Calendar,
  FolderOpen,
  ChevronRight,
  FileText,
  Loader2,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PLATFORM_CONFIG } from "@/lib/constants";

interface Post {
  id: number;
  platform: string;
  status: string;
  charCount: number | null;
}

interface Article {
  id: number;
  planDate: string;
  topicTitle: string;
  direction: string;
  researchStatus: string;
  generationStatus: string;
  posts: Post[];
}

interface Filters {
  months: { value: string; label: string }[];
  platforms: string[];
}

interface ArticlesClientProps {
  articles: Article[];
  filters: Filters;
  currentFilters: { month?: string; platform?: string; status?: string };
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

export function ArticlesClient({ articles, filters, currentFilters }: ArticlesClientProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");

  const filteredArticles = articles.filter((article) =>
    article.topicTitle.toLowerCase().includes(search.toLowerCase())
  );

  function handleFilterChange(key: string, value: string) {
    const params = new URLSearchParams();
    const newFilters = { ...currentFilters, [key]: value };

    Object.entries(newFilters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });

    router.push(`/articles?${params.toString()}`);
  }

  function clearFilters() {
    router.push("/articles");
  }

  const hasActiveFilters = currentFilters.month || currentFilters.platform;

  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={containerVariants}
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Статьи</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            {filteredArticles.length} одобренных топиков
          </p>
        </div>
      </motion.div>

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

            {/* Platform filter */}
            <select
              value={currentFilters.platform || ""}
              onChange={(e) => handleFilterChange("platform", e.target.value)}
              className="flex-shrink-0 px-3 sm:px-4 py-2.5 rounded-xl bg-secondary/50 border border-border text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all cursor-pointer"
            >
              <option value="">Платформа</option>
              {filters.platforms.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_CONFIG[p]?.name || p}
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

      {/* Articles List */}
      <motion.div variants={containerVariants} className="space-y-4">
        {filteredArticles.map((article, index) => (
          <motion.div
            key={article.id}
            variants={itemVariants}
            transition={{ delay: index * 0.02 }}
          >
            <ArticleCard article={article} />
          </motion.div>
        ))}
        {filteredArticles.length === 0 && (
          <div className="text-center py-16">
            <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">Статьи не найдены</p>
            <p className="text-sm text-muted-foreground/70 mt-1">
              Одобрите топики, чтобы начать генерацию статей
            </p>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

function ArticleCard({ article }: { article: Article }) {
  const isResearching = article.researchStatus === "processing";
  const isGenerating = article.generationStatus === "processing";
  const hasNoPosts = article.posts.length === 0;

  return (
    <motion.div
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      className="glass rounded-2xl p-4 sm:p-5"
    >
      <div className="flex items-start gap-3 sm:gap-4">
        {/* Date */}
        <div className="flex-shrink-0 text-center hidden sm:block">
          <div className="text-2xl font-bold text-foreground">
            {new Date(article.planDate).getDate()}
          </div>
          <div className="text-xs text-muted-foreground">
            {new Date(article.planDate).toLocaleDateString("ru-RU", { month: "short" })}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 sm:gap-4 mb-2 sm:mb-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 sm:hidden mb-1">
                <span className="text-xs text-muted-foreground">
                  {new Date(article.planDate).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                </span>
              </div>
              <h3 className="font-medium text-foreground line-clamp-2 text-sm sm:text-base">
                {article.topicTitle}
              </h3>
              <span className="text-xs text-muted-foreground mt-1 inline-block">
                {article.direction}
              </span>
            </div>
            <StatusBadge
              researchStatus={article.researchStatus}
              generationStatus={article.generationStatus}
              postsCount={article.posts.length}
            />
          </div>

          {/* Posts by Platform */}
          {isResearching ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-3">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Идёт исследование темы...</span>
            </div>
          ) : isGenerating ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-3">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Генерация статей...</span>
            </div>
          ) : hasNoPosts ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-3">
              <Clock className="w-4 h-4" />
              <span>Ожидает генерации статей</span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 mt-3">
              {article.posts.map((post) => (
                <Link
                  key={post.id}
                  href={`/topics/${article.id}?post=${post.id}`}
                  className={cn(
                    "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-all",
                    post.status === "approved"
                      ? "bg-success/20 text-success hover:bg-success/30"
                      : post.status === "rejected"
                      ? "bg-destructive/20 text-destructive hover:bg-destructive/30"
                      : "bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: PLATFORM_CONFIG[post.platform]?.color || "#888" }}
                  />
                  {PLATFORM_CONFIG[post.platform]?.name || post.platform}
                  {post.status === "approved" && <CheckCircle2 className="w-3 h-3" />}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Action */}
        <Link
          href={`/topics/${article.id}`}
          className="flex-shrink-0 p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </Link>
      </div>
    </motion.div>
  );
}

function StatusBadge({
  researchStatus,
  generationStatus,
  postsCount
}: {
  researchStatus: string;
  generationStatus: string;
  postsCount: number;
}) {
  if (researchStatus === "processing") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border bg-primary/20 text-primary border-primary/30">
        <Loader2 className="w-3 h-3 animate-spin" />
        Исследование
      </span>
    );
  }

  if (generationStatus === "processing") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border bg-primary/20 text-primary border-primary/30">
        <Loader2 className="w-3 h-3 animate-spin" />
        Генерация
      </span>
    );
  }

  if (generationStatus === "completed" && postsCount > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border bg-success/20 text-success border-success/30">
        <Sparkles className="w-3 h-3" />
        Готово
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border bg-warning/20 text-warning border-warning/30">
      <Clock className="w-3 h-3" />
      Ожидает
    </span>
  );
}
