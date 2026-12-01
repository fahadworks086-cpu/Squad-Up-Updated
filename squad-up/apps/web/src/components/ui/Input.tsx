import React from 'react';
import { cn } from '@/lib/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, hint, leftIcon, rightIcon, ...props }, ref) => {
    return (
      <div className="space-y-1.5 min-w-0 w-full">
        {label && (
          <label className="block text-sm font-medium text-text-secondary truncate">
            {label}
          </label>
        )}
        <div className="relative min-w-0 w-full">
          {leftIcon && (
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            className={cn(
              'w-full min-w-0 max-w-full h-10 rounded-lg bg-surface border border-border px-3 text-sm text-text-primary',
              'placeholder:text-text-secondary/50',
              'transition-all duration-200',
              'hover:border-text-secondary/50',
              'focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent/50',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              leftIcon && 'pl-10',
              rightIcon && 'pr-10',
              error && 'border-danger/50 focus:ring-danger/30 focus:border-danger/50',
              className,
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary">
              {rightIcon}
            </div>
          )}
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
        {hint && !error && <p className="text-xs text-text-secondary">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
