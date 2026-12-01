import React from 'react';
import { cn } from '@/lib/utils';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className, variant = 'text', width, height, ...props
}) => {
  const variants = {
    text: 'h-4 rounded-md',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  };

  return (
    <div
      className={cn(
        'bg-white/5 animate-pulse',
        variants[variant],
        className,
      )}
      style={{ width, height }}
      {...props}
    />
  );
};

export const CardSkeleton: React.FC = () => (
  <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
    <div className="flex items-center gap-3">
      <Skeleton variant="circular" width={40} height={40} />
      <div className="space-y-2 flex-1">
        <Skeleton width="60%" />
        <Skeleton width="40%" className="h-3" />
      </div>
    </div>
    <Skeleton height={80} variant="rectangular" />
    <div className="flex gap-2">
      <Skeleton width="30%" />
      <Skeleton width="20%" />
    </div>
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="space-y-2">
    <Skeleton height={40} variant="rectangular" />
    {Array.from({ length: rows }).map((_, i) => (
      <Skeleton key={i} height={48} variant="rectangular" className="opacity-75" />
    ))}
  </div>
);
