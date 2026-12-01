import React, { useEffect, useState } from 'react';
import { Trophy, Shield, Activity, Zap } from 'lucide-react';
import { SplashScreen as CapacitorSplash } from '@capacitor/splash-screen';

interface SplashScreenProps {
  onFinish?: () => void;
  minDurationMs?: number;
}

export default function SplashScreen({ onFinish, minDurationMs = 1800 }: SplashScreenProps) {
  const [phase, setPhase] = useState<'entering' | 'loading' | 'ready' | 'exiting'>('entering');
  const [progress, setProgress] = useState(15);
  const [statusText, setStatusText] = useState('Initializing Arena...');

  useEffect(() => {
    CapacitorSplash.hide().catch(() => {});

    const phaseTimer = setTimeout(() => {
      setPhase('loading');
    }, 200);

    const p1 = setTimeout(() => {
      setProgress(45);
      setStatusText('Syncing Tournaments & Fixtures...');
    }, 600);

    const p2 = setTimeout(() => {
      setProgress(85);
      setStatusText('Connecting to Match Engine...');
    }, 1100);

    const p3 = setTimeout(() => {
      setProgress(100);
      setStatusText('Ready for Kickoff');
      setPhase('ready');
    }, 1500);

    const exitTimer = setTimeout(() => {
      setPhase('exiting');
      const finishTimer = setTimeout(() => {
        if (onFinish) onFinish();
      }, 400);
      return () => clearTimeout(finishTimer);
    }, minDurationMs);

    return () => {
      clearTimeout(phaseTimer);
      clearTimeout(p1);
      clearTimeout(p2);
      clearTimeout(p3);
      clearTimeout(exitTimer);
    };
  }, [minDurationMs, onFinish]);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0D1117] text-white transition-opacity duration-400 ease-out overflow-hidden ${
        phase === 'exiting' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Background Decorative Pitch & Ambient Glows */}
      <div className="absolute inset-0 pointer-events-none">
        {/* Top-right neon green ambient light */}
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-[#00FF66]/15 rounded-full blur-[110px] animate-pulse"></div>
        {/* Bottom-left crimson ambient light */}
        <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-[#FF3366]/15 rounded-full blur-[110px] animate-pulse" style={{ animationDelay: '1s' }}></div>
        {/* Pitch Center Circle Line Overlay */}
        <div className="absolute inset-0 opacity-[0.04] flex items-center justify-center">
          <div className="w-[500px] h-[500px] border-2 border-white rounded-full"></div>
          <div className="absolute inset-y-0 left-1/2 w-0.5 bg-white -translate-x-1/2"></div>
        </div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-sm w-full">
        {/* Animated Brand Emblem */}
        <div className="relative mb-6">
          {/* Outer Pulsing Rings */}
          <div className="absolute -inset-3 rounded-3xl bg-gradient-to-tr from-[#00FF66]/20 via-[#FF3366]/15 to-transparent blur-md animate-ping opacity-30"></div>
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#00FF66]/30 to-[#FF3366]/30 blur-sm"></div>

          {/* Logo Badge Card */}
          <div className="relative w-24 h-24 rounded-2xl bg-gradient-to-br from-[#161B22] to-[#0D1117] border border-[#30363D] shadow-2xl flex items-center justify-center transform transition-all duration-700 hover:scale-105">
            {/* Subtle inner grid pattern */}
            <div className="absolute inset-0 bg-[radial-gradient(#00FF66_1px,transparent_1px)] [background-size:12px_12px] opacity-20 rounded-2xl"></div>

            {/* Emblem Icons */}
            <div className="relative flex items-center justify-center">
              <Shield className="w-12 h-12 text-[#00FF66] drop-shadow-[0_0_12px_rgba(0,255,102,0.6)]" strokeWidth={1.8} />
              <Trophy className="absolute w-6 h-6 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)] translate-y-[-1px]" />
              <Zap className="absolute -top-1 -right-1 w-4 h-4 text-[#FF3366] fill-[#FF3366] animate-bounce" />
            </div>
          </div>
        </div>

        {/* Brand Name & Tagline */}
        <div className="mb-8 space-y-1.5">
          <h1 className="text-3xl font-black tracking-wider text-white uppercase">
            Squad<span className="text-[#00FF66]">Up</span>
          </h1>
          <p className="text-xs font-semibold tracking-widest text-[#8B949E] uppercase">
            Football & Futsal Platform
          </p>
        </div>

        {/* Dynamic Progress Bar */}
        <div className="w-full space-y-2.5">
          <div className="w-full h-1.5 bg-[#21262D] rounded-full overflow-hidden p-0.5 border border-[#30363D] backdrop-blur-sm shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-[#00FF66] to-[#66FFAA] rounded-full transition-all duration-500 ease-out shadow-[0_0_10px_rgba(0,255,102,0.6)]"
              style={{ width: `${progress}%` }}
            ></div>
          </div>

          {/* Status Text & Indicator */}
          <div className="flex items-center justify-between text-[11px] text-[#8B949E] px-1 font-mono">
            <span className="flex items-center gap-1.5 text-white">
              <Activity size={12} className="text-[#00FF66] animate-spin" style={{ animationDuration: '3s' }} />
              {statusText}
            </span>
            <span className="text-[#00FF66] font-bold">{progress}%</span>
          </div>
        </div>
      </div>

      {/* Footer Version Notice */}
      <div className="absolute bottom-6 text-center text-[10px] text-[#8B949E] font-mono tracking-wider">
        <span>v1.0 • Powered by Turborepo</span>
      </div>
    </div>
  );
}
