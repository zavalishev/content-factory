// Hardcoded JSON response formats — users cannot break these via prompt editing

export const CONTENT_PLAN_FORMAT = `

---

## ФОРМАТ ОТВЕТА (НЕ ИЗМЕНЯТЬ)

Верни **ТОЛЬКО** валидный JSON (без markdown блоков \`\`\`json):

{
  "plan_month": "YYYY-MM-DD",
  "topics": [
    {
      "plan_date": "YYYY-MM-DD",
      "day_number": 1,
      "topic_title": "Заголовок топика",
      "direction": "Направление/категория",
      "content_type": "educational|case|news|promo",
      "target_audience": "Целевая аудитория",
      "why_important": "Почему эта тема важна",
      "key_points": ["Пункт 1", "Пункт 2", "Пункт 3"],
      "season_relevance": "winter|spring|summer|autumn|all_year",
      "priority": "high|medium|low"
    }
  ]
}

Создай по одному топику на каждый день месяца.`

export const POST_FORMAT = `

---

## ФОРМАТ ОТВЕТА (НЕ ИЗМЕНЯТЬ)

Верни **ТОЛЬКО** валидный JSON (без markdown блоков \`\`\`json):

{
  "post_body": "Полный текст поста...",
  "hashtags": ["#хештег1", "#хештег2"],
  "emoji_used": ["🏠", "💧"]
}`
