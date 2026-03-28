"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Check,
  X,
  RefreshCw,
  Edit2,
  Save,
  Loader2,
  Hash,
  AlertCircle,
  Copy,
  CheckCheck,
} from "lucide-react";

type Post = {
  id: number;
  platform: string;
  postBody: string;
  charCount: number | null;
  status: string | null;
  hashtags?: string[] | null;
  errorMessage?: string | null;
  retryCount?: number | null;
};

interface PostCardProps {
  platform: string;
  config: {
    name: string;
    color: string;
    maxChars: number;
    hashtagsSupported: boolean;
  };
  post: Post | undefined;
  topicId: number;
  onUpdate?: (postId: number, updates: Partial<Post>) => void;
}

export function PostCard({ platform, config, post, topicId, onUpdate }: PostCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [content, setContent] = useState(post?.postBody || "");
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [localStatus, setLocalStatus] = useState(post?.status || "draft");
  const [copied, setCopied] = useState(false);

  // Sync local state when post prop updates (e.g. after polling refresh)
  useEffect(() => {
    if (post?.status && post.status !== "pending") {
      setLocalStatus(post.status);
    }
  }, [post?.status]);

  useEffect(() => {
    if (post?.postBody && !isEditing) {
      setContent(post.postBody);
    }
  }, [post?.postBody, isEditing]);

  function handleCopy() {
    if (!content) return;

    // Try modern clipboard API first
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(content).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {
        fallbackCopy(content);
      });
    } else {
      fallbackCopy(content);
    }
  }

  function fallbackCopy(text: string) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
    document.body.removeChild(textarea);
  }

  const charCount = content.length;
  const charPercentage = (charCount / config.maxChars) * 100;
  const isOverLimit = charPercentage > 100;
  const isNearLimit = charPercentage > 80;

  async function handleSave() {
    if (!post) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postBody: content }),
      });
      if (res.ok) {
        setIsEditing(false);
        // Optimistic update
        onUpdate?.(post.id, { postBody: content, charCount: content.length });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAction(action: "approve" | "reject" | "regenerate") {
    if (!post) return;
    setActionLoading(action);

    // Optimistic update
    if (action === "approve" || action === "reject") {
      const newStatus = action === "approve" ? "approved" : "rejected";
      setLocalStatus(newStatus);
      onUpdate?.(post.id, { status: newStatus });
    } else if (action === "regenerate") {
      setLocalStatus("pending");
      onUpdate?.(post.id, { status: "pending" });
    }

    try {
      const res = await fetch(`/api/posts/${post.id}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId, platform }),
      });
      if (!res.ok) {
        setLocalStatus(post.status);
        onUpdate?.(post.id, { status: post.status });
        return;
      }

      // For regenerate: poll job then fetch updated post
      if (action === "regenerate") {
        const { jobId } = await res.json();
        await pollJobAndRefresh(post.id, jobId);
      }
    } finally {
      setActionLoading(null);
    }
  }

  async function pollJobAndRefresh(postId: number, jobId: string) {
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      try {
        const jobRes = await fetch(`/api/jobs/${jobId}`);
        const job = await jobRes.json();
        if (job.status === "completed") {
          const postRes = await fetch(`/api/posts/${postId}`);
          const updated = await postRes.json();
          setContent(updated.postBody);
          setLocalStatus(updated.status || "draft");
          onUpdate?.(postId, {
            postBody: updated.postBody,
            charCount: updated.charCount,
            status: updated.status,
            hashtags: updated.hashtags,
          });
          return;
        }
        if (job.status === "failed") {
          setLocalStatus("failed");
          onUpdate?.(postId, { status: "failed", errorMessage: job.error });
          return;
        }
      } catch {
        // continue polling
      }
    }
  }

  // Generate missing post for this platform
  async function handleGenerate() {
    setLoading(true);
    try {
      const res = await fetch(`/api/topics/${topicId}/generate-posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) return;
      const { jobId } = await res.json();
      // Poll for completion then reload
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const jobRes = await fetch(`/api/jobs/${jobId}`);
        const job = await jobRes.json();
        if (job.status === "completed" || job.status === "failed") {
          window.location.reload();
          return;
        }
      }
    } finally {
      setLoading(false);
    }
  }

  // Empty state
  if (!post) {
    return (
      <div className="glass rounded-2xl p-5 border-2 border-dashed border-border">
        <div className="flex items-center gap-2 mb-4">
          <div
            className="w-3 h-3 rounded-full ring-2 ring-offset-2 ring-offset-background"
            style={{ backgroundColor: config.color, ringColor: config.color }}
          />
          <span className="font-medium text-foreground">{config.name}</span>
        </div>
        <div className="text-center py-6">
          <AlertCircle className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground mb-3">Пост не сгенерирован</p>
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            {loading ? "Генерация..." : "Сгенерировать"}
          </button>
        </div>
      </div>
    );
  }

  const statusConfig: Record<string, { label: string; className: string }> = {
    pending: { label: "Ожидание", className: "bg-blue-100 text-blue-700" },
    generating: { label: "Генерация...", className: "bg-yellow-100 text-yellow-700" },
    draft: { label: "Черновик", className: "bg-muted text-muted-foreground" },
    failed: { label: "Ошибка", className: "bg-destructive/20 text-destructive border border-destructive/30" },
    approved: { label: "Одобрен", className: "bg-success/20 text-success border border-success/30" },
    rejected: { label: "Отклонён", className: "bg-orange-100 text-orange-700" },
  };

  const status = statusConfig[localStatus || "draft"] || statusConfig.draft;

  return (
    <motion.div
      layout
      className="glass rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div
            className="w-3 h-3 rounded-full ring-2 ring-offset-2 ring-offset-background"
            style={{ backgroundColor: config.color, ringColor: config.color }}
          />
          <span className="font-medium text-foreground">{config.name}</span>
        </div>
        <motion.span
          key={post.status}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className={cn("px-2.5 py-1 text-xs rounded-full font-medium", status.className)}
        >
          {status.label}
        </motion.span>
      </div>

      {/* Content */}
      <div className="p-5">
        <AnimatePresence mode="wait">
          {isEditing ? (
            <motion.div
              key="editing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full h-48 p-4 text-sm rounded-xl bg-secondary/50 border border-border text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary resize-none transition-all"
                placeholder="Введите текст поста..."
              />
            </motion.div>
          ) : (
            <motion.div
              key="viewing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-sm text-foreground/90 whitespace-pre-wrap h-48 overflow-y-auto pr-2 leading-relaxed"
            >
              {post.postBody}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Char Counter */}
        <div className="mt-4 flex items-center gap-3">
          <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(charPercentage, 100)}%` }}
              transition={{ duration: 0.3 }}
              className={cn(
                "h-full rounded-full transition-colors",
                isOverLimit
                  ? "bg-destructive"
                  : isNearLimit
                    ? "bg-warning"
                    : "bg-success"
              )}
            />
          </div>
          <span
            className={cn(
              "text-xs font-medium tabular-nums min-w-[60px] text-right",
              isOverLimit
                ? "text-destructive"
                : isNearLimit
                  ? "text-warning"
                  : "text-muted-foreground"
            )}
          >
            {charCount}/{config.maxChars}
          </span>
        </div>

        {/* Hashtags */}
        {config.hashtagsSupported && post.hashtags && post.hashtags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            <Hash className="w-3.5 h-3.5 text-muted-foreground mt-0.5" />
            {post.hashtags.slice(0, 5).map((tag, i) => (
              <span
                key={i}
                className="text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-md"
              >
                {String(tag)}
              </span>
            ))}
            {post.hashtags.length > 5 && (
              <span className="text-xs text-muted-foreground">
                +{post.hashtags.length - 5}
              </span>
            )}
          </div>
        )}

        {/* Error Message */}
        {localStatus === "failed" && post.errorMessage && (
          <div className="mt-4 p-3 bg-destructive/10 border border-destructive/30 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-medium text-destructive">Ошибка генерации</p>
                <p className="text-xs text-destructive/80 mt-1">{post.errorMessage}</p>
                {post.retryCount !== null && post.retryCount > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Попыток: {post.retryCount}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="px-5 py-4 bg-secondary/30 border-t border-border">
        <AnimatePresence mode="wait">
          {isEditing ? (
            <motion.div
              key="editing-actions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <button
                onClick={handleSave}
                disabled={loading}
                className={cn(
                  "flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all",
                  "bg-primary text-primary-foreground hover:bg-primary/90",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Сохранить
              </button>
              <button
                onClick={() => {
                  setContent(post.postBody);
                  setIsEditing(false);
                }}
                className="px-4 py-2.5 rounded-xl text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all"
              >
                Отмена
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="view-actions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              {/* Approve */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleAction("approve")}
                disabled={actionLoading !== null || localStatus === "approved"}
                className={cn(
                  "inline-flex items-center justify-center w-10 h-10 rounded-xl transition-all",
                  localStatus === "approved"
                    ? "bg-success/20 text-success cursor-default"
                    : "bg-success text-white hover:bg-success/90",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                {actionLoading === "approve" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
              </motion.button>

              {/* Reject */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleAction("reject")}
                disabled={actionLoading !== null || localStatus === "rejected"}
                className={cn(
                  "inline-flex items-center justify-center w-10 h-10 rounded-xl transition-all",
                  localStatus === "rejected"
                    ? "bg-destructive/20 text-destructive cursor-default"
                    : "bg-destructive text-white hover:bg-destructive/90",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                {actionLoading === "reject" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <X className="w-4 h-4" />
                )}
              </motion.button>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Copy */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleCopy}
                className={cn(
                  "inline-flex items-center justify-center w-10 h-10 rounded-xl border border-border transition-all",
                  copied
                    ? "bg-success/20 text-success border-success/30"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                )}
                title="Копировать текст"
              >
                {copied ? (
                  <CheckCheck className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </motion.button>

              {/* Edit */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all"
                title="Редактировать"
              >
                <Edit2 className="w-4 h-4" />
              </motion.button>

              {/* Regenerate */}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => handleAction("regenerate")}
                disabled={actionLoading !== null}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading === "regenerate" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
