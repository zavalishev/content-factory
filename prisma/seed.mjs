import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const prisma = new PrismaClient()

const settings = [
  {
    key: 'openai_api_key',
    value: '',
    type: 'secret',
    group: 'ai',
    label: 'OpenAI API Key',
    description: 'API ключ для OpenAI (GPT-4o-mini)',
  },
  {
    key: 'openai_model',
    value: 'gpt-4o-mini',
    type: 'text',
    group: 'ai',
    label: 'OpenAI Model',
    description: 'Модель для генерации контента',
  },
  {
    key: 'openai_temperature',
    value: '0.7',
    type: 'number',
    group: 'ai',
    label: 'OpenAI Temperature',
    description: 'Температура генерации (0.0 - 2.0)',
  },
  {
    key: 'openai_max_tokens',
    value: '16000',
    type: 'number',
    group: 'ai',
    label: 'OpenAI Max Tokens',
    description: 'Максимальное количество токенов в ответе',
  },
  {
    key: 'perplexity_api_key',
    value: '',
    type: 'secret',
    group: 'ai',
    label: 'Perplexity API Key',
    description: 'API ключ для Perplexity (research)',
  },
  {
    key: 'perplexity_model',
    value: 'sonar-pro',
    type: 'text',
    group: 'ai',
    label: 'Perplexity Model',
    description: 'Модель для web research',
  },
  {
    key: 'telegram_bot_token',
    value: '',
    type: 'secret',
    group: 'notifications',
    label: 'Telegram Bot Token',
    description: 'Токен бота для публикации в канал. Получите у @BotFather в Telegram.',
  },
  {
    key: 'telegram_chat_id',
    value: '',
    type: 'text',
    group: 'notifications',
    label: 'Telegram Chat ID',
    description: 'ID канала для публикации. Для публичных каналов используйте @username (например @yourchannel).',
  },
  {
    key: 'telegram_publish_time',
    value: '10:00',
    type: 'text',
    group: 'notifications',
    label: 'Время публикации',
    description: 'Время ежедневной автопубликации в Telegram-канал. Формат: ЧЧ:ММ',
  },
  {
    key: 'company_name',
    value: '',
    type: 'text',
    group: 'general',
    label: 'Название компании/блога',
    description: 'Используется в промптах при генерации контента',
  },
  {
    key: 'company_description',
    value: '',
    type: 'text',
    group: 'general',
    label: 'Описание компании/блога',
    description: 'Чем занимаетесь, какая ниша, целевая аудитория. Это описание автоматически добавляется во все промпты.',
  },
  {
    key: 'posts_per_month',
    value: '30',
    type: 'number',
    group: 'general',
    label: 'Постов в месяц',
    description: 'Количество топиков в контент-плане',
  },
]

function loadPromptFile(filename) {
  const filePath = path.join(__dirname, filename)
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf-8')
  }
  console.warn(`  Warning: ${filename} not found, using placeholder`)
  return `[Промпт "${filename}" — настройте через /settings]`
}

const PLATFORMS = ['vk', 'ok', 'linkedin', 'telegram', 'dzen', 'vc', 'tjournal', 'threads']
const PLATFORM_NAMES = {
  vk: 'ВКонтакте',
  ok: 'Одноклассники',
  linkedin: 'LinkedIn',
  telegram: 'Telegram',
  dzen: 'Дзен',
  vc: 'VC.ru',
  tjournal: 'TJournal',
  threads: 'Threads',
}

const prompts = [
  {
    slug: 'content-plan.system',
    name: 'Контент-план: системный промпт',
    contentSource: 'prompts/content-plan.system.md',
  },
  {
    slug: 'social-posts.base',
    name: 'Генерация постов: базовый промпт',
    contentSource: 'prompts/social-posts.base.md',
  },
  ...PLATFORMS.map(p => ({
    slug: `social-posts.platform.${p}`,
    name: `Генерация постов: ${PLATFORM_NAMES[p]}`,
    contentSource: `prompts/social-posts.platform.${p}.md`,
  })),
  {
    slug: 'social-posts.user-template',
    name: 'Генерация постов: шаблон user-промпта',
    contentSource: null,
    content: `## ТОПИК ДЛЯ ГЕНЕРАЦИИ ПОСТОВ

**ID:** {{id}}
**Дата:** {{plan_date}}
**Название:** {{topic_title}}
**Направление:** {{direction}}
**Тип контента:** {{content_type}}
**ЦА:** {{target_audience}}
**Почему важно:** {{why_important}}

**Ключевые пункты:**
{{key_points}}

**Сезон:** {{season_relevance}}
**Приоритет:** {{priority}}

---

## RESEARCH МАТЕРИАЛ

{{research_content}}`,
  },
  {
    slug: 'research.system',
    name: 'Research: системный промпт',
    contentSource: null,
    content: `Ты эксперт-исследователь. Твоя задача — провести глубокий research по заданному топику и предоставить:

1. Основную информацию по теме (факты, цифры, данные)
2. Практические советы и рекомендации
3. Типичные ошибки и как их избежать
4. Актуальные тренды и примеры

ВАЖНО:
- Только проверенные факты
- Конкретные цифры и примеры
- Формат: структурированный текст с заголовками`,
  },
]

async function main() {
  console.log('Seeding settings...')
  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    })
    console.log(`  + ${setting.key}`)
  }

  console.log('\nSeeding prompts...')
  for (const prompt of prompts) {
    const content = prompt.contentSource
      ? loadPromptFile(prompt.contentSource)
      : prompt.content

    await prisma.prompt.upsert({
      where: { slug: prompt.slug },
      update: {},
      create: {
        slug: prompt.slug,
        name: prompt.name,
        content,
        isActive: true,
      },
    })
    console.log(`  + ${prompt.slug}`)
  }

  console.log('\nSeed completed!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
