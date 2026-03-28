'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

type BadgeVariant = 'default' | 'draft' | 'review' | 'approved' | 'rejected' | 'published' | 'primary' | 'secondary' | 'success' | 'warning' | 'destructive';

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
  icon?: ReactNode;
  animated?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: 'bg-secondary text-secondary-foreground border border-border',
  draft: 'bg-muted text-muted-foreground',
  review: 'bg-warning/20 text-warning border border-warning/30',
  approved: 'bg-success/20 text-success border border-success/30',
  rejected: 'bg-destructive/20 text-destructive border border-destructive/30',
  published: 'bg-primary/20 text-primary border border-primary/30',
  primary: 'bg-primary/20 text-primary border border-primary/30',
  secondary: 'bg-secondary text-secondary-foreground border border-border',
  success: 'bg-success/20 text-success border border-success/30',
  warning: 'bg-warning/20 text-warning border border-warning/30',
  destructive: 'bg-destructive/20 text-destructive border border-destructive/30',
};

export function Badge({ children, variant = 'default', className, icon, animated = false }: BadgeProps) {
  const content = (
    <>
      {icon && <span className="mr-1">{icon}</span>}
      {children}
    </>
  );

  if (animated) {
    return (
      <motion.span
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className={cn(
          'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
          variantStyles[variant],
          className
        )}
      >
        {content}
      </motion.span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        variantStyles[variant],
        className
      )}
    >
      {content}
    </span>
  );
}

// Status badge with specific styles
type StatusType = 'draft' | 'pending' | 'review' | 'approved' | 'rejected' | 'published' | 'scheduled';

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
}

const statusConfig: Record<StatusType, { label: string; variant: BadgeVariant }> = {
  draft: { label: 'Черновик', variant: 'draft' },
  pending: { label: 'Ожидает', variant: 'review' },
  review: { label: 'На проверке', variant: 'review' },
  approved: { label: 'Одобрен', variant: 'approved' },
  rejected: { label: 'Отклонён', variant: 'rejected' },
  published: { label: 'Опубликован', variant: 'published' },
  scheduled: { label: 'Запланирован', variant: 'primary' },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.draft;

  return (
    <Badge variant={config.variant} className={className}>
      {config.label}
    </Badge>
  );
}

// Platform badge
interface PlatformBadgeProps {
  platform: string;
  className?: string;
}

const platformColors: Record<string, string> = {
  vk: 'bg-[#0077FF]/10 text-[#0077FF] border-[#0077FF]/30',
  telegram: 'bg-[#26A5E4]/10 text-[#26A5E4] border-[#26A5E4]/30',
  linkedin: 'bg-[#0A66C2]/10 text-[#0A66C2] border-[#0A66C2]/30',
  ok: 'bg-[#EE8208]/10 text-[#EE8208] border-[#EE8208]/30',
  dzen: 'bg-[#FFCC00]/10 text-[#FFCC00] border-[#FFCC00]/30',
  vc: 'bg-[#000000]/10 text-foreground border-border',
  tjournals: 'bg-[#E8A427]/10 text-[#E8A427] border-[#E8A427]/30',
  threads: 'bg-foreground/10 text-foreground border-border',
};

const platformLabels: Record<string, string> = {
  vk: 'VK',
  telegram: 'Telegram',
  linkedin: 'LinkedIn',
  ok: 'OK',
  dzen: 'Дзен',
  vc: 'VC.ru',
  tjournals: 'TJournal',
  threads: 'Threads',
};

export function PlatformBadge({ platform, className }: PlatformBadgeProps) {
  const colorClass = platformColors[platform.toLowerCase()] || platformColors.vc;
  const label = platformLabels[platform.toLowerCase()] || platform;

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-1 rounded-md text-xs font-medium border',
        colorClass,
        className
      )}
    >
      {label}
    </span>
  );
}
