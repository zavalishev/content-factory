"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  FileText,
  Newspaper,
  LogOut,
  Sparkles,
  Calendar,
  BarChart3,
  Settings,
  Menu,
  X,
} from "lucide-react";

const navigation = [
  { name: "Дашборд", href: "/dashboard", icon: LayoutDashboard },
  { name: "Топики", href: "/topics", icon: FileText },
  { name: "Статьи", href: "/articles", icon: Newspaper },
  { name: "Календарь", href: "/calendar", icon: Calendar, soon: true },
  { name: "Аналитика", href: "/analytics", icon: BarChart3, soon: true },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  // Close sidebar on route change
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Close sidebar on escape key
  useEffect(() => {
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="p-6">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-gradient-primary flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="absolute inset-0 rounded-xl bg-gradient-primary opacity-0 blur-lg group-hover:opacity-50 transition-opacity duration-300" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground group-hover:gradient-text transition-all duration-300">
              Content Editor
            </h1>
            <p className="text-xs text-muted-foreground">AI Content Generator</p>
          </div>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 space-y-1">
        {navigation.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const isDisabled = item.soon;

          return (
            <div key={item.href}>
              {isDisabled ? (
                <div
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium",
                    "text-muted-foreground/50 cursor-not-allowed"
                  )}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="flex-1">{item.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                    Soon
                  </span>
                </div>
              ) : (
                <Link
                  href={item.href}
                  className={cn(
                    "relative flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium",
                    "transition-all duration-200",
                    isActive
                      ? "text-foreground bg-secondary border border-border"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                  )}
                >
                  <item.icon className={cn("w-5 h-5", isActive && "text-primary")} />
                  <span>{item.name}</span>
                  {isActive && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full bg-primary" />
                  )}
                </Link>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom section */}
      <div className="p-3 space-y-1">
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium",
            "text-muted-foreground hover:text-foreground hover:bg-secondary/50",
            "transition-all duration-200"
          )}
        >
          <Settings className="w-5 h-5" />
          Настройки
        </Link>

        <div className="my-2 border-t border-border" />

        <button
          onClick={handleLogout}
          className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium w-full",
            "text-muted-foreground hover:text-destructive hover:bg-destructive/10",
            "transition-all duration-200"
          )}
        >
          <LogOut className="w-5 h-5" />
          Выйти
        </button>
      </div>

      {/* Author & Version */}
      <div className="px-6 py-3 border-t border-border space-y-1">
        <p className="text-[10px] text-muted-foreground/50">
          by{" "}
          <a href="https://zavalishev.com/" target="_blank" rel="noopener noreferrer" className="hover:text-muted-foreground transition-colors">
            Alik Zavalishchev
          </a>
          {" | "}
          <a href="https://t.me/zavalishevs" target="_blank" rel="noopener noreferrer" className="hover:text-muted-foreground transition-colors">
            Telegram
          </a>
        </p>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 glass-subtle border-b border-border px-4 py-3 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-primary flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-foreground">Content Editor</span>
        </Link>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-lg hover:bg-secondary/50 transition-colors"
        >
          {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-background/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="lg:hidden fixed top-0 left-0 bottom-0 z-50 w-72 flex flex-col glass-subtle border-r border-border pt-16"
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex flex-col w-64 min-h-screen glass-subtle border-r border-border">
        {sidebarContent}
      </div>
    </>
  );
}
