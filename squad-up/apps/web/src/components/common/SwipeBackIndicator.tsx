import React from 'react';
import { useSwipeBack } from '../../hooks/useSwipeBack';
import { ChevronLeft } from 'lucide-react';

export const SwipeBackIndicator: React.FC = () => {
  const { isSwiping, swipeProgress, touchY } = useSwipeBack();

  if (!isSwiping || swipeProgress <= 0.05) return null;

  const isTriggered = swipeProgress >= 1;
  const clampedProgress = Math.min(swipeProgress, 1.2);
  const translateX = Math.min(clampedProgress * 36, 42); // px from edge

  return (
    <div 
      className="fixed left-0 z-50 pointer-events-none transition-opacity duration-150"
      style={{
        top: `${touchY || window.innerHeight / 2}px`,
        transform: 'translateY(-50%)',
        opacity: Math.min(clampedProgress * 1.5, 1),
      }}
    >
      <div 
        className={`flex items-center justify-center rounded-r-full py-3 pr-3.5 pl-2 transition-all duration-150 shadow-2xl border-y border-r ${
          isTriggered
            ? 'bg-accent text-[#0D1117] border-accent/80 shadow-[0_0_20px_rgba(0,255,102,0.6)] scale-110'
            : 'bg-[#161B22]/95 backdrop-blur-md text-accent border-[#30363D] shadow-lg'
        }`}
        style={{
          transform: `translateX(${translateX - 20}px)`,
        }}
      >
        <ChevronLeft 
          size={22} 
          strokeWidth={isTriggered ? 3 : 2.4} 
          className={`transition-transform duration-150 ${isTriggered ? '-translate-x-0.5' : ''}`} 
        />
      </div>
    </div>
  );
};

export default SwipeBackIndicator;
