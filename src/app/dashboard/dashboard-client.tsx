"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  ArrowRight,
  TrendingUp,
  Sparkles,
  BarChart3,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Stats {
  totalTopics: number;
  pendingTopics: number;
  pendingModeration: number;
  completedTopics: number;
  totalPosts: number;
  approvedPosts: number;
  rejectedPosts: number;
  draftPosts: number;
}

interface PlatformData {
  key: string;
  name: string;
  color: string;
  count: number;
  percentage: number;
}

interface RecentTopic {
  id: number;
  topicTitle: string;
  direction: string;
  generationStatus: string;
  postsCount: number;
}

interface DashboardClientProps {
  stats: Stats;
  platformData: PlatformData[];
  recentTopics: RecentTopic[];
}

const containerVariants = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

export function DashboardClient({ stats, platformData, recentTopics }: DashboardClientProps) {
  return (
    <motion.div
      initial="initial"
      animate="animate"
      variants={containerVariants}
      className="space-y-6 sm:space-y-8"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Дашборд</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">Обзор контента и статистика</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="w-4 h-4 text-primary" />
          <span>Обновлено только что</span>
        </div>
      </motion.div>

      {/* Pending Moderation Alert */}
      {stats.pendingModeration > 0 && (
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
                {stats.pendingModeration} топиков ожидают одобрения
              </p>
            </div>
          </div>
          <Link
            href="/topics?status=pending"
            className="w-full sm:w-auto text-center px-4 py-2 rounded-xl bg-warning text-warning-foreground font-medium text-sm hover:bg-warning/90 transition-colors"
          >
            Модерировать
          </Link>
        </motion.div>
      )}

      {/* Stats Grid */}
      <motion.div
        variants={containerVariants}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6"
      >
        <StatCard
          title="Всего топиков"
          value={stats.totalTopics}
          icon={FileText}
          gradient="from-blue-500 to-blue-600"
          delay={0}
        />
        <StatCard
          title="Ожидают генерации"
          value={stats.pendingTopics}
          icon={Clock}
          gradient="from-amber-500 to-orange-500"
          delay={0.1}
        />
        <StatCard
          title="Одобрено постов"
          value={stats.approvedPosts}
          icon={CheckCircle}
          gradient="from-emerald-500 to-green-500"
          delay={0.2}
        />
        <StatCard
          title="Отклонено постов"
          value={stats.rejectedPosts}
          icon={XCircle}
          gradient="from-rose-500 to-red-500"
          delay={0.3}
        />
      </motion.div>

      {/* Summary Stats */}
      <motion.div variants={itemVariants} className="glass rounded-2xl p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-4 sm:mb-6">
          <div className="p-2 rounded-lg bg-primary/10">
            <TrendingUp className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-base sm:text-lg font-semibold">Обзор контента</h2>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          <SummaryItem label="Всего постов" value={stats.totalPosts} />
          <SummaryItem label="Черновики" value={stats.draftPosts} />
          <SummaryItem label="Завершено" value={stats.completedTopics} />
          <SummaryItem
            label="Одобрено"
            value={`${stats.totalPosts > 0 ? Math.round((stats.approvedPosts / stats.totalPosts) * 100) : 0}%`}
          />
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8">
        {/* Platform Distribution */}
        <motion.div variants={itemVariants} className="glass rounded-2xl p-4 sm:p-6">
          <div className="flex items-center gap-3 mb-4 sm:mb-6">
            <div className="p-2 rounded-lg bg-accent/10">
              <BarChart3 className="w-5 h-5 text-accent" />
            </div>
            <h2 className="text-base sm:text-lg font-semibold">Посты по платформам</h2>
          </div>
          <div className="space-y-4">
            {platformData.map((platform, index) => (
              <motion.div
                key={platform.key}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 + 0.3 }}
                className="group"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-3 h-3 rounded-full ring-2 ring-offset-2 ring-offset-background transition-all group-hover:scale-125"
                    style={{ backgroundColor: platform.color, ringColor: platform.color }}
                  />
                  <span className="text-sm text-muted-foreground w-24 group-hover:text-foreground transition-colors">
                    {platform.name}
                  </span>
                  <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${platform.percentage}%` }}
                      transition={{ delay: index * 0.05 + 0.5, duration: 0.5, ease: "easeOut" }}
                      className="h-full rounded-full transition-all"
                      style={{ backgroundColor: platform.color }}
                    />
                  </div>
                  <span className="text-sm font-medium w-12 text-right tabular-nums">
                    {platform.count}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Recent Topics */}
        <motion.div variants={itemVariants} className="glass rounded-2xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-base sm:text-lg font-semibold">Последние топики</h2>
            </div>
            <Link
              href="/topics"
              className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
            >
              Все топики
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-2">
            {recentTopics.map((topic, index) => (
              <motion.div
                key={topic.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 + 0.3 }}
              >
                <Link
                  href={`/topics/${topic.id}`}
                  className="block p-4 rounded-xl hover:bg-secondary/50 transition-all duration-200 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                        {topic.topicTitle}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">{topic.direction}</p>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <StatusBadge status={topic.generationStatus} />
                      <span className="text-xs text-muted-foreground px-2 py-1 rounded-lg bg-secondary">
                        {topic.postsCount}/8
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
            {recentTopics.length === 0 && (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Нет топиков</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  gradient,
  delay,
}: {
  title: string;
  value: number;
  icon: React.ElementType;
  gradient: string;
  delay: number;
}) {
  return (
    <motion.div
      variants={itemVariants}
      transition={{ delay }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="glass rounded-xl sm:rounded-2xl p-4 sm:p-6 cursor-default"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs sm:text-sm text-muted-foreground">{title}</p>
          <p className="text-2xl sm:text-4xl font-bold mt-1 sm:mt-2 gradient-text">{value}</p>
        </div>
        <div className={cn("p-2 sm:p-3 rounded-lg sm:rounded-xl bg-gradient-to-br", gradient)}>
          <Icon className="w-4 h-4 sm:w-6 sm:h-6 text-white" />
        </div>
      </div>
    </motion.div>
  );
}

function SummaryItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="text-center p-3 sm:p-4 rounded-xl bg-secondary/30 hover:bg-secondary/50 transition-colors">
      <p className="text-xl sm:text-2xl font-bold gradient-text">{value}</p>
      <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { label: string; className: string }> = {
    pending: { label: "Ожидает", className: "bg-warning/20 text-warning border-warning/30" },
    processing: { label: "В процессе", className: "bg-primary/20 text-primary border-primary/30" },
    completed: { label: "Готов", className: "bg-success/20 text-success border-success/30" },
    failed: { label: "Ошибка", className: "bg-destructive/20 text-destructive border-destructive/30" },
  };

  const { label, className } = config[status] || config.pending;

  return (
    <span className={cn("text-xs px-2 py-1 rounded-full border", className)}>
      {label}
    </span>
  );
}
