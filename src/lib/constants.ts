export const PLATFORMS = [
  "vk",
  "ok",
  "linkedin",
  "telegram",
  "dzen",
  "vc",
  "tjournal",
  "threads",
] as const;

export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_CONFIG: Record<
  Platform,
  {
    name: string;
    color: string;
    maxChars: number;
    hashtagsSupported: boolean;
  }
> = {
  vk: { name: "ВКонтакте", color: "#4A76A8", maxChars: 2000, hashtagsSupported: true },
  ok: { name: "Одноклассники", color: "#ED812B", maxChars: 1200, hashtagsSupported: true },
  linkedin: { name: "LinkedIn", color: "#0A66C2", maxChars: 2000, hashtagsSupported: true },
  telegram: { name: "Telegram", color: "#26A5E4", maxChars: 700, hashtagsSupported: false },
  dzen: { name: "Дзен", color: "#000000", maxChars: 6000, hashtagsSupported: true },
  vc: { name: "VC.ru", color: "#1a1a1a", maxChars: 3000, hashtagsSupported: true },
  tjournal: { name: "TJournal", color: "#333333", maxChars: 1500, hashtagsSupported: true },
  threads: { name: "Threads", color: "#000000", maxChars: 500, hashtagsSupported: false },
};

export const POST_STATUSES = [
  "pending",
  "generating",
  "draft",
  "failed",
  "approved",
  "rejected",
  "published",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const STATUS_CONFIG: Record<PostStatus, { label: string; color: string }> = {
  pending: { label: "Ожидание", color: "bg-blue-100 text-blue-700" },
  generating: { label: "Генерация...", color: "bg-yellow-100 text-yellow-700" },
  draft: { label: "Черновик", color: "bg-gray-100 text-gray-700" },
  failed: { label: "Ошибка", color: "bg-red-100 text-red-700" },
  approved: { label: "Одобрен", color: "bg-green-100 text-green-700" },
  rejected: { label: "Отклонён", color: "bg-orange-100 text-orange-700" },
  published: { label: "Опубликован", color: "bg-purple-100 text-purple-700" },
};
