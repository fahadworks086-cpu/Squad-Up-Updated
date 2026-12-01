import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { triggerHaptic } from '../lib/native';

interface SwipeBackOptions {
  edgeThreshold?: number; // max px from left edge to start gesture (e.g. 50px)
  triggerDistance?: number; // min px to trigger back navigation (e.g. 80px)
  disabled?: boolean;
}

export function useSwipeBack(options: SwipeBackOptions = {}) {
  const {
    edgeThreshold = 50,
    triggerDistance = 85,
    disabled = false,
  } = options;

  const navigate = useNavigate();
  const location = useLocation();

  const [swipeProgress, setSwipeProgress] = useState(0); // 0 to 1
  const [isSwiping, setIsSwiping] = useState(false);
  const [touchY, setTouchY] = useState(0);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const isEligibleRef = useRef(false);
  const hapticTriggeredRef = useRef(false);

  // Excluded root routes where going back is not applicable
  const isRootRoute = location.pathname === '/' || location.pathname === '/login';

  useEffect(() => {
    if (disabled || isRootRoute) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];

      // Must start near the left edge of the viewport
      if (touch.clientX <= edgeThreshold) {
        startXRef.current = touch.clientX;
        startYRef.current = touch.clientY;
        isEligibleRef.current = true;
        hapticTriggeredRef.current = false;
        setTouchY(touch.clientY);
      } else {
        isEligibleRef.current = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isEligibleRef.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const deltaX = touch.clientX - startXRef.current;
      const deltaY = touch.clientY - startYRef.current;

      // Must be horizontally dominant swipe
      if (Math.abs(deltaY) > Math.abs(deltaX) * 1.2 && !isSwiping) {
        isEligibleRef.current = false;
        setIsSwiping(false);
        setSwipeProgress(0);
        return;
      }

      if (deltaX > 10) {
        setIsSwiping(true);
        setTouchY(touch.clientY);
        const progress = Math.min(Math.max(deltaX / triggerDistance, 0), 1.2);
        setSwipeProgress(progress);

        // Haptic pulse when passing the trigger threshold
        if (progress >= 1 && !hapticTriggeredRef.current) {
          triggerHaptic('light');
          hapticTriggeredRef.current = true;
        } else if (progress < 1) {
          hapticTriggeredRef.current = false;
        }
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!isEligibleRef.current) return;
      const touch = e.changedTouches[0];
      const deltaX = touch.clientX - startXRef.current;

      if (deltaX >= triggerDistance) {
        triggerHaptic('medium');
        navigate(-1);
      }

      isEligibleRef.current = false;
      setIsSwiping(false);
      setSwipeProgress(0);
    };

    const handleTouchCancel = () => {
      isEligibleRef.current = false;
      setIsSwiping(false);
      setSwipeProgress(0);
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [disabled, isRootRoute, edgeThreshold, triggerDistance, navigate, isSwiping]);

  return {
    isSwiping,
    swipeProgress,
    touchY,
  };
}
