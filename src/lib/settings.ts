import { prisma } from "@/lib/prisma"

// Cache settings in memory for the duration of a request
let settingsCache: Map<string, string> | null = null
let cacheTimestamp = 0
const CACHE_TTL = 60_000 // 1 minute

async function loadSettings(): Promise<Map<string, string>> {
  const now = Date.now()
  if (settingsCache && now - cacheTimestamp < CACHE_TTL) {
    return settingsCache
  }

  const settings = await prisma.setting.findMany()
  settingsCache = new Map(settings.map((s) => [s.key, s.value]))
  cacheTimestamp = now
  return settingsCache
}

export async function getSetting(key: string): Promise<string> {
  const settings = await loadSettings()
  const value = settings.get(key)
  if (!value) {
    throw new Error(`Setting "${key}" not found or empty`)
  }
  return value
}

export async function getSettingOrDefault(
  key: string,
  defaultValue: string
): Promise<string> {
  const settings = await loadSettings()
  return settings.get(key) || defaultValue
}

export function invalidateSettingsCache() {
  settingsCache = null
}
