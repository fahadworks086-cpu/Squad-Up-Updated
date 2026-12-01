import React from 'react';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: number; label: string };
  className?: string;
  accentColor?: string;
  description?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title, value, icon, trend, className, accentColor, description,
}) => {
  const trendColor = trend
    ? trend.value > 0
      ? 'text-accent'
      : trend.value < 0
        ? 'text-danger'
        : 'text-text-secondary'
    : '';

  const TrendIcon = trend
    ? trend.value > 0
      ? TrendingUp
      : trend.value < 0
        ? TrendingDown
        : Minus
    : null;

  return (
    <div
      className={cn(
        'relative overflow-hidden glass-card p-4 sm:p-6 group hover-lift',
        className,
      )}
    >
      {/* Gradient accent */}
      <div
        className="absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-10 group-hover:opacity-20 transition-opacity duration-500"
        style={{ background: accentColor || '#00FF66' }}
      />

      <div className="relative flex items-start justify-between">
        <div className="space-y-2 sm:space-y-3">
          <p className="text-xs sm:text-sm font-medium text-text-secondary">{title}</p>
          <p className="text-2xl sm:text-3xl font-bold text-text-primary tracking-tight animate-count-up">
            {value}
          </p>
          {description && (
            <p className="text-xs text-text-secondary">{description}</p>
          )}
          {trend && (
            <div className={cn('flex items-center gap-1 text-xs font-medium', trendColor)}>
              {TrendIcon && <TrendIcon className="w-3.5 h-3.5" />}
              <span>{trend.value > 0 ? '+' : ''}{trend.value}%</span>
              <span className="text-text-secondary ml-1">{trend.label}</span>
            </div>
          )}
        </div>
        <div className={cn(
          'p-3 rounded-xl bg-accent/10 text-accent',
        )} style={accentColor ? { backgroundColor: `${accentColor}15`, color: accentColor } : {}}>
          {icon}
        </div>
      </div>
    </div>
  );
};
