import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'danger' | 'accent';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  default: 'bg-surface-elevated hover:bg-[#30363D] text-text-primary border border-border',
  outline: 'bg-transparent hover:bg-surface-elevated text-text-primary border border-border hover:border-text-secondary',
  ghost: 'bg-transparent hover:bg-surface-elevated text-text-secondary hover:text-text-primary',
  danger: 'bg-danger hover:bg-[#E62855] text-white font-semibold shadow-lg shadow-danger/25 hover:shadow-danger/40',
  accent: 'bg-accent hover:bg-accent-hover text-[#0D1117] font-bold shadow-lg shadow-accent/25 hover:shadow-accent/40',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2.5',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', isLoading, leftIcon, rightIcon, children, disabled, onClick, type, ...props }, ref) => {
    const { addToast } = useUIStore();

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (onClick) {
        onClick(e);
      } else if (type !== 'submit') {
        addToast({
          title: 'Action Triggered',
          description: 'This feature is being implemented in the next phase.',
          type: 'info',
        });
      }
    };

    return (
      <button
        ref={ref}
        type={type}
        onClick={handleClick}
        disabled={disabled || isLoading}
        className={cn(
          'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'active:scale-[0.98]',
          variantStyles[variant],
          sizeStyles[size],
          className,
        )}
        {...props}
      >
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
        {children}
        {rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
