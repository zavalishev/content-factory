"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  Settings,
  Key,
  Bot,
  FileText,
  Save,
  Eye,
  EyeOff,
  Check,
  Loader2,
  Send,
  Clock,
  Info,
} from "lucide-react";

interface Setting {
  id: string;
  key: string;
  value: string;
  type: string;
  group: string;
  label: string;
  description: string | null;
}

interface PromptItem {
  id: string;
  slug: string;
  name: string;
  version: number;
  isActive: boolean;
  updatedAt: string;
}

interface PromptFull extends PromptItem {
  content: string;
}

type Tab = "ai" | "general" | "notifications" | "prompts";

const TAB_CONFIG: { id: Tab; label: string; icon: typeof Settings }[] = [
  { id: "ai", label: "AI", icon: Bot },
  { id: "general", label: "Общие", icon: Settings },
  { id: "notifications", label: "Telegram", icon: Send },
  { id: "prompts", label: "Промпты", icon: FileText },
];

const OPENAI_MODELS = [
  { value: "gpt-4o-mini", label: "GPT-4o Mini", description: "Быстрая и дешёвая" },
  { value: "gpt-4o", label: "GPT-4o", description: "Баланс скорости и качества" },
  { value: "gpt-4.1", label: "GPT-4.1", description: "Улучшенная версия GPT-4" },
  { value: "gpt-4.1-mini", label: "GPT-4.1 Mini", description: "Компактная GPT-4.1" },
  { value: "gpt-4.1-nano", label: "GPT-4.1 Nano", description: "Самая быстрая" },
  { value: "gpt-5", label: "GPT-5", description: "Самая мощная" },
  { value: "gpt-5-mini", label: "GPT-5 Mini", description: "Мощная и доступная" },
  { value: "o3-mini", label: "o3-mini", description: "Reasoning, дешёвая" },
  { value: "o4-mini", label: "o4-mini", description: "Reasoning, новая" },
];

const HIDDEN_AI_SETTINGS = ["openai_model", "openai_temperature", "openai_max_tokens", "perplexity_model"];

export function SettingsClient() {
  const [activeTab, setActiveTab] = useState<Tab>("ai");
  const [settings, setSettings] = useState<Record<string, Setting[]>>({});
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [visibleSecrets, setVisibleSecrets] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  // Prompt editing state
  const [editingPrompt, setEditingPrompt] = useState<string | null>(null);
  const [promptContent, setPromptContent] = useState<string>("");
  const [savingPrompt, setSavingPrompt] = useState(false);

  // Telegram test state
  const [testMessage, setTestMessage] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    loadSettings();
    loadPrompts();
  }, []);

  async function loadSettings() {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      setSettings(data);
    } catch (err) {
      console.error("Failed to load settings:", err);
    } finally {
      setLoading(false);
    }
  }

  async function loadPrompts() {
    try {
      const res = await fetch("/api/prompts");
      const data = await res.json();
      setPrompts(data);
    } catch (err) {
      console.error("Failed to load prompts:", err);
    }
  }

  function handleSettingChange(key: string, value: string) {
    setEditedValues((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function getSettingValue(setting: Setting): string {
    return editedValues[setting.key] ?? setting.value;
  }

  function toggleSecretVisibility(key: string) {
    setVisibleSecrets((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function saveSettings() {
    setSaving(true);
    try {
      const updates = Object.entries(editedValues).map(([key, value]) => ({
        key,
        value,
      }));

      if (updates.length === 0) {
        setSaved(true);
        return;
      }

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: updates }),
      });

      if (res.ok) {
        setSaved(true);
        setEditedValues({});
        await loadSettings();
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (err) {
      console.error("Failed to save:", err);
    } finally {
      setSaving(false);
    }
  }

  async function openPromptEditor(slug: string) {
    try {
      const res = await fetch(`/api/prompts/${slug}`);
      const data: PromptFull = await res.json();
      setEditingPrompt(slug);
      setPromptContent(data.content);
    } catch (err) {
      console.error("Failed to load prompt:", err);
    }
  }

  async function savePrompt() {
    if (!editingPrompt) return;
    setSavingPrompt(true);
    try {
      const res = await fetch(`/api/prompts/${editingPrompt}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: promptContent }),
      });

      if (res.ok) {
        setEditingPrompt(null);
        setPromptContent("");
        await loadPrompts();
      }
    } catch (err) {
      console.error("Failed to save prompt:", err);
    } finally {
      setSavingPrompt(false);
    }
  }

  async function sendTestTelegram() {
    if (!testMessage.trim()) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/settings/test-telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: testMessage }),
      });
      const data = await res.json();
      if (res.ok) {
        setTestResult({ ok: true, text: "Сообщение отправлено!" });
        setTestMessage("");
      } else {
        setTestResult({ ok: false, text: data.error || "Ошибка отправки" });
      }
    } catch {
      setTestResult({ ok: false, text: "Не удалось подключиться к серверу" });
    } finally {
      setSendingTest(false);
      setTimeout(() => setTestResult(null), 5000);
    }
  }

  const hasChanges = Object.keys(editedValues).length > 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Настройки</h1>
          <p className="text-sm text-muted-foreground mt-1">
            API ключи, модели, промпты и уведомления
          </p>
        </div>
        {activeTab !== "prompts" && (
          <Button
            variant={saved ? "success" : "primary"}
            onClick={saveSettings}
            loading={saving}
            disabled={!hasChanges && !saved}
            icon={saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          >
            {saved ? "Сохранено" : "Сохранить"}
          </Button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-lg bg-secondary/50 border border-border w-fit">
        {TAB_CONFIG.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === tab.id
                ? "bg-background text-foreground shadow-sm border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Settings content */}
      {activeTab !== "prompts" ? (
        <div className="grid gap-4">
          {/* AI tab: model selector */}
          {activeTab === "ai" && (
            <Card>
              <CardContent className="py-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-primary" />
                    <label className="text-sm font-medium text-foreground">
                      Модель OpenAI
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Модель для генерации контента
                  </p>
                  <select
                    value={
                      editedValues["openai_model"] ??
                      (settings["ai"] || []).find((s) => s.key === "openai_model")?.value ??
                      "gpt-4o-mini"
                    }
                    onChange={(e) => handleSettingChange("openai_model", e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    {OPENAI_MODELS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label} — {m.description}
                      </option>
                    ))}
                  </select>
                </div>
              </CardContent>
            </Card>
          )}

          {(settings[activeTab] || [])
            .filter((s) => !(activeTab === "ai" && HIDDEN_AI_SETTINGS.includes(s.key)))
            .map((setting) => (
            <Card key={setting.key}>
              <CardContent className="py-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {setting.type === "secret" && (
                      <Key className="w-4 h-4 text-warning" />
                    )}
                    <label className="text-sm font-medium text-foreground">
                      {setting.label}
                    </label>
                  </div>
                  {setting.description && (
                    <p className="text-xs text-muted-foreground">
                      {setting.description}
                    </p>
                  )}
                  {setting.key === "company_description" ? (
                    <Textarea
                      value={getSettingValue(setting)}
                      onChange={(e) =>
                        handleSettingChange(setting.key, e.target.value)
                      }
                      placeholder="Опишите вашу компанию/блог: чем занимаетесь, какая ниша, целевая аудитория, тон коммуникации..."
                      autoResize
                      minRows={4}
                    />
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        type={
                          setting.type === "secret" &&
                          !visibleSecrets.has(setting.key)
                            ? "password"
                            : "text"
                        }
                        value={getSettingValue(setting)}
                        onChange={(e) =>
                          handleSettingChange(setting.key, e.target.value)
                        }
                        placeholder={setting.label}
                        className="flex-1"
                      />
                      {setting.type === "secret" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => toggleSecretVisibility(setting.key)}
                        >
                          {visibleSecrets.has(setting.key) ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
          {(!settings[activeTab] || settings[activeTab].length === 0) && (
            <p className="text-muted-foreground text-sm py-8 text-center">
              Нет настроек в этой группе
            </p>
          )}

          {/* Telegram extra blocks */}
          {activeTab === "notifications" && (
            <>
              {/* Publish time */}
              <Card>
                <CardContent className="py-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary" />
                      <label className="text-sm font-medium text-foreground">
                        Время публикации (МСК)
                      </label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Каждый день в указанное время система проверяет одобренные посты на сегодня и публикует их в канал.
                    </p>
                    <Input
                      type="time"
                      value={
                        editedValues["telegram_publish_time"] ??
                        (settings["notifications"] || []).find(
                          (s) => s.key === "telegram_publish_time"
                        )?.value ??
                        "10:00"
                      }
                      onChange={(e) =>
                        handleSettingChange("telegram_publish_time", e.target.value)
                      }
                      className="w-32"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Test send */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Тест отправки в канал</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Отправьте тестовое сообщение, чтобы убедиться что бот и канал настроены правильно.
                  </p>
                  <Textarea
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    placeholder="Введите текст тестового сообщения..."
                    className="min-h-[80px] text-sm"
                  />
                  <div className="flex items-center gap-3">
                    <Button
                      variant="primary"
                      onClick={sendTestTelegram}
                      loading={sendingTest}
                      disabled={!testMessage.trim()}
                      icon={<Send className="w-4 h-4" />}
                    >
                      Отправить тест
                    </Button>
                    {testResult && (
                      <span
                        className={`text-sm ${
                          testResult.ok ? "text-success" : "text-destructive"
                        }`}
                      >
                        {testResult.text}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Setup instructions */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-primary" />
                    <CardTitle className="text-base">Как настроить автопубликацию</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4 text-sm text-muted-foreground">
                    <div>
                      <h4 className="font-medium text-foreground mb-1">1. Создайте бота</h4>
                      <ul className="list-disc list-inside space-y-1 ml-1">
                        <li>Откройте <span className="text-foreground font-medium">@BotFather</span> в Telegram</li>
                        <li>Отправьте команду <code className="bg-secondary px-1.5 py-0.5 rounded text-xs">/newbot</code></li>
                        <li>Введите имя бота (например &quot;My Publisher&quot;)</li>
                        <li>Введите username бота (например &quot;my_publisher_bot&quot;)</li>
                        <li>Скопируйте полученный токен и вставьте в поле &quot;Telegram Bot Token&quot; выше</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-1">2. Добавьте бота в канал</h4>
                      <ul className="list-disc list-inside space-y-1 ml-1">
                        <li>Откройте ваш Telegram-канал</li>
                        <li>Перейдите в настройки канала → Администраторы</li>
                        <li>Нажмите &quot;Добавить администратора&quot;</li>
                        <li>Найдите вашего бота по username</li>
                        <li>Дайте ему право &quot;Публикация сообщений&quot;</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-1">3. Укажите Chat ID</h4>
                      <ul className="list-disc list-inside space-y-1 ml-1">
                        <li>Для публичного канала: укажите <code className="bg-secondary px-1.5 py-0.5 rounded text-xs">@username</code> канала (например <code className="bg-secondary px-1.5 py-0.5 rounded text-xs">@yourchannel</code>)</li>
                        <li>Для приватного: отправьте сообщение в канал, затем откройте <code className="bg-secondary px-1.5 py-0.5 rounded text-xs">https://api.telegram.org/bot&lt;TOKEN&gt;/getUpdates</code> и найдите chat id</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-medium text-foreground mb-1">4. Проверьте</h4>
                      <p className="ml-1">Сохраните настройки и отправьте тестовое сообщение через форму выше.</p>
                    </div>
                    <div className="border-t border-border pt-3 mt-3">
                      <h4 className="font-medium text-foreground mb-1">Как работает автопубликация</h4>
                      <p className="ml-1">
                        Каждый день в указанное время система проверяет, есть ли одобренные Telegram-посты
                        на сегодняшнюю дату (по контент-плану). Если есть — публикует в канал и ставит статус &quot;Опубликован&quot;.
                        Если поста нет или он не одобрен — ничего не происходит.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      ) : editingPrompt ? (
        /* Prompt editor */
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {prompts.find((p) => p.slug === editingPrompt)?.name ||
                  editingPrompt}
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditingPrompt(null);
                    setPromptContent("");
                  }}
                >
                  Отмена
                </Button>
                <Button
                  variant="primary"
                  onClick={savePrompt}
                  loading={savingPrompt}
                  icon={<Save className="w-4 h-4" />}
                >
                  Сохранить
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea
              value={promptContent}
              onChange={(e) => setPromptContent(e.target.value)}
              className="font-mono text-sm"
              placeholder="Содержимое промпта..."
              autoResize
              minRows={15}
            />
            <p className="text-xs text-muted-foreground mt-2">
              {promptContent.length} символов
            </p>
          </CardContent>
        </Card>
      ) : (
        /* Prompt list */
        <div className="grid gap-4">
          {prompts.map((prompt) => (
            <Card
              key={prompt.id}
              hover
              onClick={() => openPromptEditor(prompt.slug)}
            >
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-foreground">
                      {prompt.name}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      {prompt.slug} &middot; v{prompt.version} &middot;{" "}
                      {new Date(prompt.updatedAt).toLocaleDateString("ru-RU")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs px-2 py-1 rounded ${
                        prompt.isActive
                          ? "bg-success/10 text-success"
                          : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {prompt.isActive ? "Активен" : "Неактивен"}
                    </span>
                    <FileText className="w-4 h-4 text-muted-foreground" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          {prompts.length === 0 && (
            <p className="text-muted-foreground text-sm py-8 text-center">
              Нет промптов. Запустите seed для инициализации.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
