import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { triggerHaptic } from '../../lib/native';
import { RefreshCw, ArrowDown, Check, Sparkles } from 'lucide-react';

interface PullToRefreshProps {
  children: React.ReactNode;
  onRefresh?: () => Promise<void>;
  className?: string;
  scrollRef?: React.RefObject<HTMLElement | null>;
}

const PULL_THRESHOLD = 70; // px required to trigger refresh
const MAX_PULL = 110; // max px pull down distance
const DAMPING = 0.42; // damping factor for natural spring feel

export default function PullToRefresh({
  children,
  onRefresh,
  className = '',
  scrollRef,
}: PullToRefreshProps) {
  const queryClient = useQueryClient();
  const { checkAuth } = useAuthStore();
  const { addToast } = useUIStore();

  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef(0);
  const isEligibleRef = useRef(false);
  const hapticTriggeredRef = useRef(false);

  // Get active scroll container
  const getScrollContainer = useCallback(() => {
    if (scrollRef && scrollRef.current) return scrollRef.current;
    if (containerRef.current) {
      // Check if container or its parent is the scrollable element
      let el: HTMLElement | null = containerRef.current;
      while (el) {
        const overflowY = window.getComputedStyle(el).overflowY;
        if (overflowY === 'auto' || overflowY === 'scroll') return el;
        el = el.parentElement;
      }
    }
    return document.documentElement;
  }, [scrollRef]);

  const executeRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setIsPulling(false);
    setPullDistance(PULL_THRESHOLD);
    triggerHaptic('medium');

    try {
      const startTime = Date.now();
      
      // Execute custom refresh or invalidate all react-queries & sync auth
      if (onRefresh) {
        await onRefresh();
      } else {
        await Promise.all([
          queryClient.invalidateQueries(),
          checkAuth().catch(() => {}),
        ]);
      }

      // Ensure at least 600ms for smooth feedback
      const elapsed = Date.now() - startTime;
      if (elapsed < 600) {
        await new Promise((r) => setTimeout(r, 600 - elapsed));
      }

      setIsSuccess(true);
      triggerHaptic('success');
      await new Promise((r) => setTimeout(r, 450));
    } catch (err) {
      console.warn('Pull-to-refresh error:', err);
    } finally {
      setIsRefreshing(false);
      setIsSuccess(false);
      setPullDistance(0);
    }
  }, [onRefresh, queryClient, checkAuth]);

  useEffect(() => {
    const targetElement = containerRef.current;
    if (!targetElement) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (isRefreshing || e.touches.length !== 1) return;
      const scrollEl = getScrollContainer();
      
      // Only eligible if scrolled to the very top
      if (scrollEl.scrollTop <= 1) {
        startYRef.current = e.touches[0].clientY;
        isEligibleRef.current = true;
        hapticTriggeredRef.current = false;
      } else {
        isEligibleRef.current = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isEligibleRef.current || isRefreshing || e.touches.length !== 1) return;
      const scrollEl = getScrollContainer();

      if (scrollEl.scrollTop > 1) {
        isEligibleRef.current = false;
        setPullDistance(0);
        setIsPulling(false);
        return;
      }

      const currentY = e.touches[0].clientY;
      const rawDelta = currentY - startYRef.current;

      if (rawDelta > 0) {
        // Prevent default overscroll bounce while pulling
        if (e.cancelable && rawDelta > 5) {
          e.preventDefault();
        }

        const dampedDistance = Math.min(rawDelta * DAMPING, MAX_PULL);
        setPullDistance(dampedDistance);
        setIsPulling(true);

        if (dampedDistance >= PULL_THRESHOLD && !hapticTriggeredRef.current) {
          triggerHaptic('light');
          hapticTriggeredRef.current = true;
        } else if (dampedDistance < PULL_THRESHOLD) {
          hapticTriggeredRef.current = false;
        }
      } else {
        setPullDistance(0);
        setIsPulling(false);
      }
    };

    const handleTouchEnd = () => {
      if (!isEligibleRef.current || isRefreshing) return;
      isEligibleRef.current = false;

      if (pullDistance >= PULL_THRESHOLD) {
        executeRefresh();
      } else {
        setIsPulling(false);
        setPullDistance(0);
      }
    };

    const handleTouchCancel = () => {
      isEligibleRef.current = false;
      if (!isRefreshing) {
        setIsPulling(false);
        setPullDistance(0);
      }
    };

    targetElement.addEventListener('touchstart', handleTouchStart, { passive: true });
    targetElement.addEventListener('touchmove', handleTouchMove, { passive: false });
    targetElement.addEventListener('touchend', handleTouchEnd, { passive: true });
    targetElement.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      targetElement.removeEventListener('touchstart', handleTouchStart);
      targetElement.removeEventListener('touchmove', handleTouchMove);
      targetElement.removeEventListener('touchend', handleTouchEnd);
      targetElement.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [isRefreshing, pullDistance, getScrollContainer, executeRefresh]);

  const progress = Math.min(pullDistance / PULL_THRESHOLD, 1);
  const rotationDegrees = progress * 240;

  return (
    <div ref={containerRef} className={`relative min-h-full w-full max-w-full min-w-0 flex flex-col overflow-x-hidden ${className}`}>
      {/* Pull-down Indicator Container */}
      <div
        className="pointer-events-none absolute left-0 right-0 top-0 flex justify-center z-40 transition-transform duration-200 ease-out"
        style={{
          transform: `translateY(${pullDistance > 0 ? pullDistance - 48 : -50}px)`,
          opacity: pullDistance > 8 || isRefreshing ? 1 : 0,
        }}
      >
        <div
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border shadow-2xl backdrop-blur-xl transition-all ${
            isSuccess
              ? 'bg-accent/20 border-accent/60 text-accent scale-105 shadow-[0_0_20px_rgba(0,255,102,0.4)]'
              : progress >= 1 || isRefreshing
                ? 'bg-surface/90 border-accent/50 text-accent shadow-[0_0_15px_rgba(0,255,102,0.25)]'
                : 'bg-surface/80 border-border/80 text-text-secondary'
          }`}
        >
          {isSuccess ? (
            <>
              <Check className="w-4 h-4 text-accent animate-scale-in stroke-[3]" />
              <span className="text-xs font-bold text-accent">Updated!</span>
            </>
          ) : isRefreshing ? (
            <>
              <RefreshCw className="w-4 h-4 text-accent animate-spin" />
              <span className="text-xs font-bold text-text-primary">Refreshing SquadUp...</span>
            </>
          ) : progress >= 1 ? (
            <>
              <Sparkles className="w-4 h-4 text-accent animate-pulse" />
              <span className="text-xs font-bold text-accent">Release to refresh</span>
            </>
          ) : (
            <>
              <div 
                className="w-4 h-4 flex items-center justify-center transition-transform"
                style={{ transform: `rotate(${rotationDegrees}deg)` }}
              >
                <ArrowDown className="w-3.5 h-3.5 text-text-secondary" />
              </div>
              <span className="text-xs font-medium text-text-secondary">Pull down to refresh</span>
            </>
          )}
        </div>
      </div>

      {/* Main Content with dynamic spring translateY */}
      <div
        className="flex-1 w-full max-w-full min-w-0 flex flex-col transition-transform duration-150 ease-out"
        style={{
          transform: isPulling || isRefreshing ? `translateY(${pullDistance * 0.4}px)` : 'translateY(0px)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
