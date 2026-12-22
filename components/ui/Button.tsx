'use client';

import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  children: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      className,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 font-ui font-semibold rounded-xl cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal_purple focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none whitespace-nowrap';

    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-royal_purple hover:bg-royal_purple-hover text-white shadow-sm shadow-royal_purple/20',
      secondary:
        'bg-soft_lavender_grey hover:bg-soft_lavender_grey-deep text-text-primary',
      outline:
        'border border-royal_purple/40 bg-white text-royal_purple hover:bg-royal_purple-soft hover:border-royal_purple',
      ghost: 'bg-transparent text-royal_purple hover:bg-royal_purple-soft',
      destructive: 'bg-destructive hover:bg-red-700 text-white shadow-sm',
      gold: 'bg-champagne_gold hover:brightness-95 text-text-primary shadow-sm',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-9 px-4 text-[13px]',
      md: 'h-11 px-6 text-[14px]',
      lg: 'h-13 px-8 text-[15px]',
    };

    return (
      <motion.button
        ref={ref}
        whileTap={disabled || isLoading ? undefined : { scale: 0.98 }}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
        {children}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
