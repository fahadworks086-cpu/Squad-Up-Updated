import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Tabs, TabPanel } from '../../components/ui/Tabs';
import { StatsCard } from '../../components/ui/StatsCard';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { quickMatchesApi } from '../../services/api';
import { playHalfEndBell, playWhistle, playWhistlePattern, playGoalChime } from '../../lib/sound';
import { triggerHaptic } from '../../lib/native';
import { QuickMatch, QuickMatchPlayer, QuickMatchEvent, QuickMatchStatus, QuickMatchEventType } from '@squadup/types';
import {
  Zap,
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  Trophy,
  Shield,
  Activity,
  Award,
  Bell,
  CheckCircle2,
  Clock,
  Flame,
  ArrowRight,
  UserCheck,
  Calendar,
  Sparkles,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  PlusCircle,
  AlertCircle
} from 'lucide-react';

const FUTSAL_POSITIONS = [
  { id: 'GK', label: '🧤 GK - Goalkeeper' },
  { id: 'FIX', label: '🛡️ FIX - Fixo (Defender)' },
  { id: 'ALA-L', label: '⚡ ALA-L - Ala Left (Wing)' },
  { id: 'ALA-R', label: '⚡ ALA-R - Ala Right (Wing)' },
  { id: 'PIV', label: '🎯 PIV - Pivot (Striker)' },
  { id: 'UNI', label: '🔄 UNI - Universal' },
];

interface PlayerRosterInput {
  id: string;
  name: string;
  jerseyNumber: number;
  position: string;
  isStarter: boolean;
  isUser: boolean;
}

export default function QuickMatchPage() {
  const { user } = useAuthStore();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'match' | 'history' | 'stats'>('match');

  // ----------------------------------------------------
  // Match Setup State
  // ----------------------------------------------------
  const [teamAName, setTeamAName] = useState(user?.name ? `${user.name.split(' ')[0]}'s Squad` : 'My Squad');
  const [teamBName, setTeamBName] = useState('Opponent FC');
  const [halfDuration, setHalfDuration] = useState<number>(15); // in minutes
  const [playersAside, setPlayersAside] = useState<number>(5);
  const [subsCount, setSubsCount] = useState<number>(3);
  const [matchNotes, setMatchNotes] = useState('');

  // Roster lists
  const [teamAPlayers, setTeamAPlayers] = useState<PlayerRosterInput[]>([]);
  const [teamBPlayers, setTeamBPlayers] = useState<PlayerRosterInput[]>([]);

  // ----------------------------------------------------
  // Active Match State
  // ----------------------------------------------------
  const [activeMatch, setActiveMatch] = useState<QuickMatch | null>(null);
  const [currentHalf, setCurrentHalf] = useState<number>(1);
  const [timerSeconds, setTimerSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [halfCompletedAlert, setHalfCompletedAlert] = useState<boolean>(false);

  // Modals
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [modalEventType, setModalEventType] = useState<string>('GOAL');
  const [selectedTeam, setSelectedTeam] = useState<'TEAM_A' | 'TEAM_B'>('TEAM_A');
  const [modalPrimaryPlayer, setModalPrimaryPlayer] = useState<string>('');
  const [modalSecondaryPlayer, setModalSecondaryPlayer] = useState<string>('');
  const [modalNotes, setModalNotes] = useState<string>('');

  // End Match & POTM Modal
  const [endMatchModalOpen, setEndMatchModalOpen] = useState(false);
  const [selectedPotm, setSelectedPotm] = useState<string>('');

  // ----------------------------------------------------
  // Queries
  // ----------------------------------------------------
  const { data: historyData, isLoading: isLoadingHistory, refetch: refetchHistory } = useQuery({
    queryKey: ['quickMatchesHistory'],
    queryFn: async () => {
      const res = await quickMatchesApi.getAll(1, 50);
      return res.data || res;
    },
  });

  const { data: userQuickStats, isLoading: isLoadingStats, refetch: refetchStats } = useQuery({
    queryKey: ['quickMatchesStats'],
    queryFn: async () => {
      const res = await quickMatchesApi.getStats();
      return res.data;
    },
  });

  // ----------------------------------------------------
  // Initial Roster Generation on settings change
  // ----------------------------------------------------
  useEffect(() => {
    // Only generate default roster if there is no active match in progress
    if (!activeMatch) {
      // Build Team A
      const startersA: PlayerRosterInput[] = [];
      const startersCount = playersAside;
      const subsCountNum = subsCount;

      for (let i = 0; i < startersCount; i++) {
        if (i === 0) {
          // Current User
          startersA.push({
            id: `a-starter-${i}`,
            name: user?.name || 'You (Captain)',
            jerseyNumber: (user as any)?.jerseyNumber || 10,
            position: (user as any)?.position || 'PIV',
            isStarter: true,
            isUser: true,
          });
        } else {
          const defaultPos = i === 1 ? 'GK' : i === 2 ? 'FIX' : i === 3 ? 'ALA-L' : 'ALA-R';
          startersA.push({
            id: `a-starter-${i}`,
            name: `Teammate ${i}`,
            jerseyNumber: i + 1,
            position: defaultPos,
            isStarter: true,
            isUser: false,
          });
        }
      }

      for (let i = 0; i < subsCountNum; i++) {
        startersA.push({
          id: `a-sub-${i}`,
          name: `Sub ${i + 1}`,
          jerseyNumber: startersCount + i + 1,
          position: 'UNI',
          isStarter: false,
          isUser: false,
        });
      }
      setTeamAPlayers(startersA);

      // Build Team B
      const startersB: PlayerRosterInput[] = [];
      for (let i = 0; i < startersCount; i++) {
        const defaultPos = i === 0 ? 'GK' : i === 1 ? 'FIX' : i === 2 ? 'ALA-L' : i === 3 ? 'ALA-R' : 'PIV';
        startersB.push({
          id: `b-starter-${i}`,
          name: `Rival ${i + 1}`,
          jerseyNumber: i + 1,
          position: defaultPos,
          isStarter: true,
          isUser: false,
        });
      }
      for (let i = 0; i < subsCountNum; i++) {
        startersB.push({
          id: `b-sub-${i}`,
          name: `Rival Sub ${i + 1}`,
          jerseyNumber: startersCount + i + 1,
          position: 'UNI',
          isStarter: false,
          isUser: false,
        });
      }
      setTeamBPlayers(startersB);
    }
  }, [playersAside, subsCount, user, activeMatch]);

  // ----------------------------------------------------
  // Match Timer Engine with Auto-Stop & Bell Chime
  // ----------------------------------------------------
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    const targetSeconds = (halfDuration || 15) * 60;

    if (isTimerRunning && activeMatch) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          const nextSec = prev + 1;
          if (nextSec >= targetSeconds) {
            // Half time reached! Auto stop timer and ring bell chime
            setIsTimerRunning(false);
            setHalfCompletedAlert(true);
            playHalfEndBell();
            triggerHaptic('success');
            addToast({
              type: 'info',
              title: `🔔 Half Time Bell!`,
              description: `${currentHalf === 1 ? '1st Half' : '2nd Half'} duration completed! Timer stopped automatically.`,
            });
            return targetSeconds;
          }
          return nextSec;
        });
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning, activeMatch, halfDuration, currentHalf, addToast]);

  // ----------------------------------------------------
  // Handlers: Start Match
  // ----------------------------------------------------
  const handleStartMatch = async () => {
    triggerHaptic('medium');
    try {
      const allPlayersPayload = [
        ...teamAPlayers.map((p) => ({
          team: 'TEAM_A' as const,
          name: p.name.trim() || 'Player A',
          jerseyNumber: p.jerseyNumber,
          position: p.position,
          isStarter: p.isStarter,
          isUser: p.isUser,
        })),
        ...teamBPlayers.map((p) => ({
          team: 'TEAM_B' as const,
          name: p.name.trim() || 'Player B',
          jerseyNumber: p.jerseyNumber,
          position: p.position,
          isStarter: p.isStarter,
          isUser: false,
        })),
      ];

      const res = await quickMatchesApi.create({
        teamAName: teamAName.trim() || 'My Squad',
        teamBName: teamBName.trim() || 'Opponent FC',
        halfDuration,
        playersAside,
        subsCount,
        notes: matchNotes,
        status: QuickMatchStatus.IN_PROGRESS,
        currentHalf: 1,
        players: allPlayersPayload,
      });

      const createdMatch = res.data;
      setActiveMatch(createdMatch);
      setCurrentHalf(1);
      setTimerSeconds(0);
      setIsTimerRunning(true);
      setHalfCompletedAlert(false);

      playWhistle(0.5);
      addToast({
        type: 'success',
        title: '⚽ Match Kicked Off!',
        description: `1st Half started (${halfDuration} mins). Timer is now live.`,
      });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Failed to start quick match',
        description: err.response?.data?.message || 'Please check the match configuration.',
      });
    }
  };

  // ----------------------------------------------------
  // Handlers: Timer Controls
  // ----------------------------------------------------
  const toggleTimer = () => {
    triggerHaptic('light');
    if (!isTimerRunning) {
      playWhistle(0.3);
    }
    setIsTimerRunning(!isTimerRunning);
  };

  const handleStartSecondHalf = async () => {
    triggerHaptic('medium');
    setCurrentHalf(2);
    setTimerSeconds(0);
    setIsTimerRunning(true);
    setHalfCompletedAlert(false);
    playWhistle(0.5);

    if (activeMatch) {
      try {
        const res = await quickMatchesApi.update(activeMatch.id, {
          currentHalf: 2,
        });
        setActiveMatch(res.data);
      } catch {}
    }

    addToast({
      type: 'success',
      title: '🔥 2nd Half Kicked Off!',
      description: `Timer started for the final half.`,
    });
  };

  // ----------------------------------------------------
  // Handlers: Events (Goals, Assists, Cards, etc.)
  // ----------------------------------------------------
  const openEventModal = (type: string, team: 'TEAM_A' | 'TEAM_B') => {
    triggerHaptic('light');
    setModalEventType(type);
    setSelectedTeam(team);
    setModalPrimaryPlayer('');
    setModalSecondaryPlayer('');
    setModalNotes('');
    setEventModalOpen(true);
  };

  const handleAddEvent = async () => {
    if (!activeMatch) return;
    triggerHaptic('medium');

    try {
      const matchMinute = Math.max(1, Math.floor(timerSeconds / 60) + (currentHalf === 2 ? halfDuration : 0));
      const teamRoster = selectedTeam === 'TEAM_A' ? activeMatch.players?.filter(p => p.team === 'TEAM_A') : activeMatch.players?.filter(p => p.team === 'TEAM_B');
      
      const primaryPlayerObj = teamRoster?.find(p => p.id === modalPrimaryPlayer || p.name === modalPrimaryPlayer);
      const secondaryPlayerObj = teamRoster?.find(p => p.id === modalSecondaryPlayer || p.name === modalSecondaryPlayer);

      let finalNotes = modalNotes;
      if (modalEventType === 'GOAL') {
        finalNotes = `Goal by ${primaryPlayerObj?.name || 'Player'}`;
        if (secondaryPlayerObj) {
          finalNotes += ` (Assist: ${secondaryPlayerObj.name})`;
        }
      } else if (modalEventType === 'OWN_GOAL') {
        finalNotes = `Own goal by ${primaryPlayerObj?.name || 'Player'}`;
      } else if (modalEventType === 'FREE_KICK') {
        finalNotes = modalNotes ? `Free Kick: ${modalNotes}` : `Free kick taken by ${primaryPlayerObj?.name || 'Player'}`;
      } else if (modalEventType === 'PENALTY_SCORED') {
        finalNotes = `Penalty scored by ${primaryPlayerObj?.name || 'Player'}`;
      } else if (modalEventType === 'PENALTY_MISSED') {
        finalNotes = `Penalty missed by ${primaryPlayerObj?.name || 'Player'}`;
      }

      const res = await quickMatchesApi.addEvent(activeMatch.id, {
        team: selectedTeam,
        type: modalEventType,
        minute: matchMinute,
        playerName: primaryPlayerObj?.name || modalPrimaryPlayer || undefined,
        playerId: primaryPlayerObj?.id || undefined,
        assistPlayerName: secondaryPlayerObj?.name || undefined,
        notes: finalNotes,
      });

      setActiveMatch(res.data);
      setEventModalOpen(false);

      if (modalEventType === 'GOAL' || modalEventType === 'PENALTY_SCORED') {
        playGoalChime();
        addToast({
          type: 'success',
          title: '⚽ GOOOAAAL!',
          description: `${primaryPlayerObj?.name || 'Player'} scored for ${selectedTeam === 'TEAM_A' ? activeMatch.teamAName : activeMatch.teamBName}!`,
        });
      } else {
        addToast({
          type: 'success',
          title: `${modalEventType} Recorded`,
          description: `Event logged at minute ${matchMinute}'.`,
        });
      }

      queryClient.invalidateQueries({ queryKey: ['quickMatchesHistory'] });
      queryClient.invalidateQueries({ queryKey: ['quickMatchesStats'] });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Failed to record event',
        description: err.response?.data?.message || 'Please try again.',
      });
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!activeMatch) return;
    triggerHaptic('light');

    try {
      const res = await quickMatchesApi.removeEvent(activeMatch.id, eventId);
      setActiveMatch(res.data);
      addToast({
        type: 'info',
        title: 'Event Removed',
        description: 'Match score and timeline updated.',
      });
      queryClient.invalidateQueries({ queryKey: ['quickMatchesHistory'] });
      queryClient.invalidateQueries({ queryKey: ['quickMatchesStats'] });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Failed to delete event',
        description: err.response?.data?.message || 'Please try again.',
      });
    }
  };

  // ----------------------------------------------------
  // Handlers: End Match & POTM
  // ----------------------------------------------------
  const handleFinishMatch = async () => {
    if (!activeMatch) return;
    triggerHaptic('success');

    try {
      const res = await quickMatchesApi.update(activeMatch.id, {
        status: QuickMatchStatus.COMPLETED,
        potmName: selectedPotm || undefined,
      });

      setActiveMatch(res.data);
      setIsTimerRunning(false);
      setEndMatchModalOpen(false);

      playWhistlePattern([0.3, 0.3, 0.8]);

      addToast({
        type: 'success',
        title: '🏆 Match Completed!',
        description: 'Stats have been saved to your profile career record.',
      });

      queryClient.invalidateQueries({ queryKey: ['quickMatchesHistory'] });
      queryClient.invalidateQueries({ queryKey: ['quickMatchesStats'] });
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Failed to conclude match',
        description: err.response?.data?.message || 'Please try again.',
      });
    }
  };

  const handleResetToNewMatch = () => {
    setActiveMatch(null);
    setTimerSeconds(0);
    setIsTimerRunning(false);
    setHalfCompletedAlert(false);
    setSelectedPotm('');
  };

  const handleDeleteHistoryMatch = async (id: string) => {
    triggerHaptic('light');
    try {
      await quickMatchesApi.delete(id);
      addToast({ type: 'success', title: 'Quick match removed from history' });
      queryClient.invalidateQueries({ queryKey: ['quickMatchesHistory'] });
      queryClient.invalidateQueries({ queryKey: ['quickMatchesStats'] });
    } catch (err: any) {
      addToast({ type: 'error', title: 'Failed to delete match' });
    }
  };

  // Format timer MM:SS
  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const targetSecs = (halfDuration || 15) * 60;
  const progressPercent = Math.min(100, (timerSeconds / targetSecs) * 100);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-surface-elevated via-surface to-surface-elevated p-6 rounded-2xl border border-border shadow-lg relative overflow-hidden">
        <div className="absolute -right-6 -bottom-6 w-36 h-36 bg-accent/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-accent/15 text-accent border border-accent/30 shadow-[0_0_15px_rgba(0,255,102,0.2)]">
              <Zap size={24} className="fill-accent/20" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-text-primary tracking-tight">
                Quick Match <span className="text-accent">Arena</span>
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
                Set custom halves, team rosters, and track live stats with automated timer bell chimes.
              </p>
            </div>
          </div>
        </div>

        {/* Action Header Tabs */}
        <div className="flex items-center gap-2 bg-background/80 p-1.5 rounded-xl border border-border/80 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('match')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'match'
                ? 'bg-accent text-background font-bold shadow-md shadow-accent/20'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Play size={14} className={activeTab === 'match' ? 'fill-background' : ''} />
            {activeMatch ? 'Live Center' : 'New Match'}
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'history'
                ? 'bg-accent text-background font-bold shadow-md shadow-accent/20'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <Clock size={14} />
            History ({historyData?.total || historyData?.data?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'stats'
                ? 'bg-accent text-background font-bold shadow-md shadow-accent/20'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            <TrendingUp size={14} />
            My Stats
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: LIVE MATCH OR PRE-MATCH SETUP */}
      {/* ========================================================================= */}
      {activeTab === 'match' && (
        <>
          {!activeMatch ? (
            /* PRE-MATCH SETUP WIZARD */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Match Configuration */}
              <div className="lg:col-span-4 space-y-6">
                <Card className="p-6 border-border bg-surface shadow-md relative overflow-hidden">
                  <h2 className="text-lg font-bold text-text-primary mb-4 flex items-center gap-2">
                    <Shield size={18} className="text-accent" /> Match Settings
                  </h2>

                  {/* Half Duration Setting */}
                  <div className="space-y-3 mb-6">
                    <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider">
                      ⏱️ Half Duration (Minutes)
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[5, 10, 15, 20].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setHalfDuration(mins)}
                          className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all ${
                            halfDuration === mins
                              ? 'bg-accent/20 border-accent text-accent shadow-sm'
                              : 'bg-background border-border/70 text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {mins}m
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <Input
                        type="number"
                        min="1"
                        max="90"
                        value={halfDuration}
                        onChange={(e) => setHalfDuration(Math.max(1, parseInt(e.target.value) || 15))}
                        placeholder="Custom mins"
                        className="text-center font-bold text-accent"
                      />
                      <span className="text-xs text-text-secondary whitespace-nowrap">mins / half</span>
                    </div>
                    <p className="text-[11px] text-text-secondary">
                      🔔 A referee bell and whistle will automatically chime and pause the timer when each half completes.
                    </p>
                  </div>

                  {/* Players aside setting */}
                  <div className="space-y-3 mb-6">
                    <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider">
                      👥 Players a Side
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[4, 5, 6, 7].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setPlayersAside(num)}
                          className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all ${
                            playersAside === num
                              ? 'bg-accent/20 border-accent text-accent shadow-sm'
                              : 'bg-background border-border/70 text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {num}v{num}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Substitutes count */}
                  <div className="space-y-3 mb-6">
                    <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider">
                      🔄 Substitutes per Team
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[1, 2, 3, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setSubsCount(num)}
                          className={`py-2 px-2 text-xs font-bold rounded-lg border transition-all ${
                            subsCount === num
                              ? 'bg-accent/20 border-accent text-accent shadow-sm'
                              : 'bg-background border-border/70 text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {num} Subs
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Team Names */}
                  <div className="space-y-4 pt-4 border-t border-border/60">
                    <div>
                      <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">
                        🛡️ Your Team Name
                      </label>
                      <Input
                        value={teamAName}
                        onChange={(e) => setTeamAName(e.target.value)}
                        placeholder="e.g. Thunder FC"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1">
                        ⚔️ Opponent Team Name
                      </label>
                      <Input
                        value={teamBName}
                        onChange={(e) => setTeamBName(e.target.value)}
                        placeholder="e.g. Shadow FC"
                      />
                    </div>
                  </div>

                  {/* Kickoff button */}
                  <div className="mt-8 pt-4 border-t border-border/60">
                    <Button
                      variant="accent"
                      size="lg"
                      onClick={handleStartMatch}
                      className="w-full py-4 text-base font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-accent/25 hover:shadow-accent/40"
                    >
                      <Play size={18} className="fill-background" />
                      Kick Off Quick Match
                    </Button>
                  </div>
                </Card>
              </div>

              {/* Right Column: Squad & Roster Lineup Builder */}
              <div className="lg:col-span-8 space-y-6">
                <Card className="p-6 border-border bg-surface shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                    <div>
                      <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
                        <Activity size={18} className="text-accent" /> Team Lineups & Squad Roster
                      </h2>
                      <p className="text-xs text-text-secondary">
                        Assign player names, positions, and jersey numbers for both squads.
                      </p>
                    </div>
                    <Badge variant="accent" className="self-start text-xs font-semibold px-2.5 py-1">
                      {playersAside} Starters + {subsCount} Subs
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Team A Roster */}
                    <div className="p-4 rounded-xl bg-background/70 border border-border/80 space-y-4">
                      <div className="flex items-center justify-between border-b border-border/60 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-accent animate-pulse" />
                          <span className="font-bold text-sm text-accent truncate">{teamAName || 'Team A'}</span>
                        </div>
                        <span className="text-[11px] font-mono text-text-secondary">
                          {teamAPlayers.length} Players
                        </span>
                      </div>

                      <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                        {teamAPlayers.map((player, idx) => (
                          <div
                            key={player.id}
                            className={`p-2.5 rounded-lg border text-xs flex items-center gap-2 transition-all ${
                              player.isUser
                                ? 'bg-accent/10 border-accent/40 shadow-sm'
                                : 'bg-surface border-border/60'
                            }`}
                          >
                            <span className="w-6 h-6 rounded-full bg-surface-elevated font-mono font-bold flex items-center justify-center text-[11px] flex-shrink-0 text-text-secondary border border-border/60">
                              {player.jerseyNumber || idx + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={player.name}
                                onChange={(e) => {
                                  const updated = [...teamAPlayers];
                                  updated[idx].name = e.target.value;
                                  setTeamAPlayers(updated);
                                }}
                                className="w-full bg-transparent font-medium text-text-primary focus:outline-none focus:border-accent text-xs truncate"
                                placeholder={`Player ${idx + 1}`}
                              />
                            </div>
                            <select
                              value={player.position}
                              onChange={(e) => {
                                const updated = [...teamAPlayers];
                                updated[idx].position = e.target.value;
                                setTeamAPlayers(updated);
                              }}
                              className="bg-background border border-border text-[11px] rounded px-1.5 py-0.5 text-text-secondary focus:text-text-primary focus:outline-none"
                            >
                              {FUTSAL_POSITIONS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.id}
                                </option>
                              ))}
                            </select>
                            {player.isUser && (
                              <span className="px-1.5 py-0.5 text-[9px] font-bold bg-accent text-background rounded uppercase flex-shrink-0">
                                ⭐ You
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Team B Roster */}
                    <div className="p-4 rounded-xl bg-background/70 border border-border/80 space-y-4">
                      <div className="flex items-center justify-between border-b border-border/60 pb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-danger animate-pulse" />
                          <span className="font-bold text-sm text-danger truncate">{teamBName || 'Team B'}</span>
                        </div>
                        <span className="text-[11px] font-mono text-text-secondary">
                          {teamBPlayers.length} Players
                        </span>
                      </div>

                      <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                        {teamBPlayers.map((player, idx) => (
                          <div
                            key={player.id}
                            className="p-2.5 rounded-lg border bg-surface border-border/60 text-xs flex items-center gap-2"
                          >
                            <span className="w-6 h-6 rounded-full bg-surface-elevated font-mono font-bold flex items-center justify-center text-[11px] flex-shrink-0 text-text-secondary border border-border/60">
                              {player.jerseyNumber || idx + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={player.name}
                                onChange={(e) => {
                                  const updated = [...teamBPlayers];
                                  updated[idx].name = e.target.value;
                                  setTeamBPlayers(updated);
                                }}
                                className="w-full bg-transparent font-medium text-text-primary focus:outline-none focus:border-accent text-xs truncate"
                                placeholder={`Rival Player ${idx + 1}`}
                              />
                            </div>
                            <select
                              value={player.position}
                              onChange={(e) => {
                                const updated = [...teamBPlayers];
                                updated[idx].position = e.target.value;
                                setTeamBPlayers(updated);
                              }}
                              className="bg-background border border-border text-[11px] rounded px-1.5 py-0.5 text-text-secondary focus:text-text-primary focus:outline-none"
                            >
                              {FUTSAL_POSITIONS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.id}
                                </option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          ) : (
            /* ========================================================================= */
            /* LIVE MATCH TRACKER (MATCH CENTER) */
            /* ========================================================================= */
            <div className="space-y-6">
              {/* Half Completed Announcement Banner */}
              {halfCompletedAlert && (
                <div className="bg-accent/15 border-2 border-accent text-text-primary p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_0_25px_rgba(0,255,102,0.25)] animate-bounce-slow">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-accent text-background rounded-full font-bold">
                      <Bell size={20} className="animate-spin" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-accent">
                        🔔 {currentHalf === 1 ? '1st Half Completed!' : 'Full Time Reached!'}
                      </h3>
                      <p className="text-xs text-text-secondary">
                        {currentHalf === 1
                          ? 'Referee bell chimed and timer paused automatically. Take a half-time breather or kick off the 2nd half.'
                          : 'Match regulation time has ended. Select POTM and finalize the match score.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {currentHalf === 1 ? (
                      <Button variant="accent" size="sm" onClick={handleStartSecondHalf} className="font-bold flex items-center gap-1.5">
                        <Play size={14} /> Start 2nd Half
                      </Button>
                    ) : (
                      <Button variant="danger" size="sm" onClick={() => setEndMatchModalOpen(true)} className="font-bold flex items-center gap-1.5">
                        <Trophy size={14} /> Conclude Match
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Digital Neon Scoreboard */}
              <Card className="p-6 sm:p-8 border-border bg-gradient-to-b from-surface via-surface-elevated to-surface relative overflow-hidden shadow-2xl">
                <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                  {/* Team A Side */}
                  <div className="text-center md:text-left flex-1">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-accent block mb-1">
                      {teamAPlayers.find(p => p.isUser)?.name ? '⭐ Your Squad' : 'Home Squad'}
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight truncate">
                      {activeMatch.teamAName}
                    </h2>
                    <p className="text-xs text-text-secondary mt-1">
                      {activeMatch.players?.filter(p => p.team === 'TEAM_A').length || playersAside} Players
                    </p>
                  </div>

                  {/* Center Live Score & Digital Timer */}
                  <div className="flex flex-col items-center gap-3">
                    {/* Status Badge */}
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${isTimerRunning ? 'bg-accent animate-ping' : 'bg-warning'}`} />
                      <Badge variant={isTimerRunning ? 'accent' : 'default'} className="font-mono text-xs px-3 py-1 font-bold">
                        {activeMatch.status === QuickMatchStatus.COMPLETED
                          ? '🏆 COMPLETED'
                          : currentHalf === 1
                          ? '🔥 1ST HALF'
                          : '⚡ 2ND HALF'}
                      </Badge>
                    </div>

                    {/* Big Score Display */}
                    <div className="flex items-center gap-6">
                      <span className="text-5xl sm:text-6xl font-black text-text-primary tracking-wider font-mono">
                        {activeMatch.teamAScore}
                      </span>
                      <span className="text-text-secondary font-mono text-xl px-3 py-1 bg-background/80 border border-border rounded-lg">
                        :
                      </span>
                      <span className="text-5xl sm:text-6xl font-black text-text-primary tracking-wider font-mono">
                        {activeMatch.teamBScore}
                      </span>
                    </div>

                    {/* Neon Timer Box */}
                    <div className="mt-1 bg-background border border-border/80 px-6 py-2 rounded-xl text-3xl sm:text-4xl font-mono text-accent tracking-widest font-extrabold shadow-[0_0_20px_rgba(0,255,102,0.15)] flex items-center gap-2">
                      <Clock size={20} className="text-accent/70" />
                      <span>{formatTimer(timerSeconds)}</span>
                      <span className="text-xs text-text-secondary font-normal font-sans ml-1">
                        / {halfDuration}m
                      </span>
                    </div>

                    {/* Half Progress Bar */}
                    <div className="w-48 bg-background h-1.5 rounded-full overflow-hidden border border-border/60 mt-1">
                      <div
                        className="bg-accent h-full transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Team B Side */}
                  <div className="text-center md:text-right flex-1">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-danger block mb-1">
                      ⚔️ Opponent Squad
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight truncate">
                      {activeMatch.teamBName}
                    </h2>
                    <p className="text-xs text-text-secondary mt-1">
                      {activeMatch.players?.filter(p => p.team === 'TEAM_B').length || playersAside} Players
                    </p>
                  </div>
                </div>

                {/* Match Controller Strip */}
                <div className="mt-8 pt-6 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {activeMatch.status !== QuickMatchStatus.COMPLETED && (
                      <>
                        <Button
                          variant={isTimerRunning ? 'outline' : 'accent'}
                          size="sm"
                          onClick={toggleTimer}
                          className="flex items-center gap-2 font-bold px-4"
                        >
                          {isTimerRunning ? (
                            <>
                              <Pause size={16} /> Pause Timer
                            </>
                          ) : (
                            <>
                              <Play size={16} className="fill-current" /> Resume Timer
                            </>
                          )}
                        </Button>

                        {currentHalf === 1 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleStartSecondHalf}
                            className="flex items-center gap-1.5"
                          >
                            <ArrowRight size={15} /> Switch to 2nd Half
                          </Button>
                        )}
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {activeMatch.status !== QuickMatchStatus.COMPLETED ? (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setEndMatchModalOpen(true)}
                        className="flex items-center gap-1.5 font-bold"
                      >
                        <Trophy size={15} /> End Match & Pick POTM
                      </Button>
                    ) : (
                      <Button
                        variant="accent"
                        size="sm"
                        onClick={handleResetToNewMatch}
                        className="flex items-center gap-1.5 font-bold"
                      >
                        <Plus size={15} /> Start Another Match
                      </Button>
                    )}
                  </div>
                </div>
              </Card>

              {/* Quick Stat Buttons Grid (Both Teams) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Team A Quick Actions */}
                <Card className="p-5 border-border bg-surface shadow-md">
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-border/60">
                    <span className="font-bold text-sm text-accent flex items-center gap-2">
                      <Shield size={16} /> {activeMatch.teamAName} Actions
                    </span>
                    <span className="text-xs font-mono text-text-secondary">
                      Score: {activeMatch.teamAScore}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => openEventModal('GOAL', 'TEAM_A')}
                      className="font-bold flex items-center justify-center gap-1 text-xs"
                    >
                      ⚽ Goal (+1)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('FREE_KICK', 'TEAM_A')}
                      className="text-xs"
                    >
                      🎯 Free Kick
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('PENALTY_SCORED', 'TEAM_A')}
                      className="text-xs"
                    >
                      🥅 Penalty (+1)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('YELLOW_CARD', 'TEAM_A')}
                      className="text-xs text-warning border-warning/30 hover:bg-warning/10"
                    >
                      🟨 Yellow Card
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('RED_CARD', 'TEAM_A')}
                      className="text-xs text-danger border-danger/30 hover:bg-danger/10"
                    >
                      🟥 Red Card
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('OWN_GOAL', 'TEAM_A')}
                      className="text-xs text-text-secondary"
                    >
                      💥 Own Goal
                    </Button>
                  </div>
                </Card>

                {/* Team B Quick Actions */}
                <Card className="p-5 border-border bg-surface shadow-md">
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-border/60">
                    <span className="font-bold text-sm text-danger flex items-center gap-2">
                      <Shield size={16} /> {activeMatch.teamBName} Actions
                    </span>
                    <span className="text-xs font-mono text-text-secondary">
                      Score: {activeMatch.teamBScore}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => openEventModal('GOAL', 'TEAM_B')}
                      className="font-bold flex items-center justify-center gap-1 text-xs"
                    >
                      ⚽ Goal (+1)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('FREE_KICK', 'TEAM_B')}
                      className="text-xs"
                    >
                      🎯 Free Kick
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('PENALTY_SCORED', 'TEAM_B')}
                      className="text-xs"
                    >
                      🥅 Penalty (+1)
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('YELLOW_CARD', 'TEAM_B')}
                      className="text-xs text-warning border-warning/30 hover:bg-warning/10"
                    >
                      🟨 Yellow Card
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('RED_CARD', 'TEAM_B')}
                      className="text-xs text-danger border-danger/30 hover:bg-danger/10"
                    >
                      🟥 Red Card
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEventModal('OWN_GOAL', 'TEAM_B')}
                      className="text-xs text-text-secondary"
                    >
                      💥 Own Goal
                    </Button>
                  </div>
                </Card>
              </div>

              {/* Live Events Timeline Feed */}
              <Card className="p-6 border-border bg-surface shadow-md">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-text-primary flex items-center gap-2">
                    <Activity size={18} className="text-accent" /> Live Timeline & Recorded Stats
                  </h3>
                  <Badge variant="default" className="text-xs">
                    {activeMatch.events?.length || 0} Events
                  </Badge>
                </div>

                {(!activeMatch.events || activeMatch.events.length === 0) ? (
                  <div className="text-center py-8 text-text-secondary text-sm border border-dashed border-border rounded-xl">
                    No match stats or events recorded yet. Tap the buttons above to log goals, assists, and cards!
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeMatch.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-background/80 border border-border/70 hover:border-accent/30 transition-all"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-10 text-center font-mono font-bold text-accent text-xs bg-surface px-2 py-1 rounded border border-border">
                            {ev.minute}'
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-text-primary">
                                {ev.type.replace('_', ' ')}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                ev.team === 'TEAM_A' ? 'bg-accent/20 text-accent' : 'bg-danger/20 text-danger'
                              }`}>
                                {ev.team === 'TEAM_A' ? activeMatch.teamAName : activeMatch.teamBName}
                              </span>
                            </div>
                            <p className="text-xs text-text-secondary mt-0.5">
                              {ev.notes || ev.playerName || 'Match action'}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteEvent(ev.id)}
                          className="p-1.5 text-text-secondary hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
                          title="Delete / Undo this event"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MATCH HISTORY */}
      {/* ========================================================================= */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <Clock size={18} className="text-accent" /> Quick Match History
            </h2>
            <Button variant="outline" size="sm" onClick={() => refetchHistory()} className="flex items-center gap-1.5">
              <RefreshCw size={14} /> Refresh
            </Button>
          </div>

          {isLoadingHistory ? (
            <div className="text-center py-12 text-text-secondary text-sm">Loading match history...</div>
          ) : (!historyData?.data || historyData.data.length === 0) ? (
            <Card className="p-12 text-center border-border bg-surface">
              <Zap size={36} className="mx-auto text-text-secondary opacity-40 mb-3" />
              <h3 className="font-bold text-base text-text-primary mb-1">No Quick Matches Logged Yet</h3>
              <p className="text-xs text-text-secondary max-w-sm mx-auto mb-6">
                Start a friendly match with custom halves and your team stats will automatically appear here!
              </p>
              <Button variant="accent" size="sm" onClick={() => setActiveTab('match')}>
                <Play size={14} className="mr-1.5" /> Start New Match
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {historyData.data.map((m: QuickMatch) => {
                const userWon = m.teamAScore > m.teamBScore;
                const isDraw = m.teamAScore === m.teamBScore;
                const resultText = userWon ? 'VICTORY' : isDraw ? 'DRAW' : 'DEFEAT';
                const resultVariant = userWon ? 'accent' : isDraw ? 'default' : 'danger';

                return (
                  <Card key={m.id} className="p-5 border-border bg-surface hover:border-accent/40 transition-all shadow-md">
                    <div className="flex items-center justify-between mb-3 border-b border-border/60 pb-2">
                      <span className="text-[11px] font-mono text-text-secondary flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(m.playedAt || m.createdAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                      <Badge variant={resultVariant as any} className="text-[10px] font-bold px-2 py-0.5">
                        {resultText}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between my-4">
                      <div className="w-5/12 text-left">
                        <p className="font-bold text-sm text-text-primary truncate">{m.teamAName}</p>
                        <span className="text-[10px] text-accent font-semibold">Your Squad</span>
                      </div>
                      <div className="w-2/12 text-center">
                        <span className="font-mono text-2xl font-black text-text-primary">
                          {m.teamAScore} - {m.teamBScore}
                        </span>
                      </div>
                      <div className="w-5/12 text-right">
                        <p className="font-bold text-sm text-text-primary truncate">{m.teamBName}</p>
                        <span className="text-[10px] text-danger font-semibold">Opponents</span>
                      </div>
                    </div>

                    {m.potmName && (
                      <div className="flex items-center gap-1.5 text-xs text-accent bg-accent/10 px-2.5 py-1.5 rounded-lg mb-3">
                        <Award size={14} />
                        <span className="font-semibold">POTM: {m.potmName}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-border/60 text-xs text-text-secondary">
                      <span>{m.playersAside}v{m.playersAside} • {m.halfDuration}m Halves</span>
                      <button
                        onClick={() => handleDeleteHistoryMatch(m.id)}
                        className="text-text-secondary hover:text-danger p-1 rounded transition-colors"
                        title="Delete match"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: USER CAREER STATS */}
      {/* ========================================================================= */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
                <TrendingUp size={18} className="text-accent" /> Quick Match Career Performance
              </h2>
              <p className="text-xs text-text-secondary">
                Cumulative friendly & quick match stats recorded under your profile.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetchStats()} className="flex items-center gap-1.5">
              <RefreshCw size={14} /> Refresh Stats
            </Button>
          </div>

          {isLoadingStats ? (
            <div className="text-center py-12 text-text-secondary text-sm">Loading career stats...</div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatsCard
                  title="Matches Played"
                  value={userQuickStats?.totalMatches || 0}
                  icon={<Zap size={20} className="text-accent" />}
                  description="Total quick matches"
                />
                <StatsCard
                  title="Win Rate"
                  value={`${userQuickStats?.winPercentage || 0}%`}
                  icon={<Trophy size={20} className="text-accent" />}
                  description={`${userQuickStats?.wins || 0}W / ${userQuickStats?.draws || 0}D / ${userQuickStats?.losses || 0}L`}
                />
                <StatsCard
                  title="Goals Scored"
                  value={userQuickStats?.goals || 0}
                  icon={<Flame size={20} className="text-accent" />}
                  description="Individual career goals"
                />
                <StatsCard
                  title="Assists Provided"
                  value={userQuickStats?.assists || 0}
                  icon={<Sparkles size={20} className="text-accent" />}
                  description="Key passes & assists"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <StatsCard
                  title="Free Kicks"
                  value={userQuickStats?.freeKicks || 0}
                  icon={<Activity size={20} className="text-accent" />}
                  description="Direct set piece actions"
                />
                <StatsCard
                  title="Penalties"
                  value={userQuickStats?.penalties || 0}
                  icon={<Shield size={20} className="text-accent" />}
                  description="Spot kicks taken"
                />
                <StatsCard
                  title="Player of Match"
                  value={userQuickStats?.potmAwards || 0}
                  icon={<Award size={20} className="text-accent" />}
                  description="MVP honors earned"
                />
                <StatsCard
                  title="Discipline"
                  value={`${userQuickStats?.yellowCards || 0}🟨 ${userQuickStats?.redCards || 0}🟥`}
                  icon={<AlertCircle size={20} className="text-warning" />}
                  description="Cards received"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* EVENT MODAL (GOAL, ASSIST, CARD, FREE KICK, PENALTY) */}
      {/* ========================================================================= */}
      <Modal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title={`Record ${modalEventType.replace('_', ' ')} for ${
          selectedTeam === 'TEAM_A' ? activeMatch?.teamAName : activeMatch?.teamBName
        }`}
      >
        <div className="space-y-4 pt-3">
          {/* Primary Player Selection */}
          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
              Player Involved
            </label>
            <Select
              value={modalPrimaryPlayer}
              onChange={(val) => setModalPrimaryPlayer(val as string)}
              options={[
                { value: '', label: 'Select Player from Roster' },
                ...(activeMatch?.players
                  ?.filter((p) => p.team === selectedTeam)
                  ?.map((p) => ({
                    value: p.id,
                    label: `${p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}${p.name} ${p.isUser ? '⭐ (You)' : ''} [${p.position || 'UNI'}]`,
                  })) || []),
              ]}
            />
          </div>

          {/* Secondary Player (Assist) for Goals */}
          {modalEventType === 'GOAL' && (
            <div>
              <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
                👟 Assist Provider (Optional)
              </label>
              <Select
                value={modalSecondaryPlayer}
                onChange={(val) => setModalSecondaryPlayer(val as string)}
                options={[
                  { value: '', label: 'No Assist (Solo / Rebound)' },
                  ...(activeMatch?.players
                    ?.filter((p) => p.team === selectedTeam)
                    ?.map((p) => ({
                      value: p.id,
                      label: `${p.jerseyNumber ? `#${p.jerseyNumber} ` : ''}${p.name} ${p.isUser ? '⭐ (You)' : ''}`,
                    })) || []),
                ]}
              />
            </div>
          )}

          {/* Optional Notes */}
          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
              Notes (Optional)
            </label>
            <Input
              value={modalNotes}
              onChange={(e) => setModalNotes(e.target.value)}
              placeholder="e.g. Top corner curler, Header, Tap-in"
            />
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setEventModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={handleAddEvent}
              disabled={!modalPrimaryPlayer}
              className="font-bold px-5"
            >
              Submit {modalEventType.replace('_', ' ')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* END MATCH & POTM MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={endMatchModalOpen}
        onClose={() => setEndMatchModalOpen(false)}
        title="🏆 Conclude Quick Match"
      >
        <div className="space-y-4 pt-3">
          <p className="text-xs text-text-secondary">
            Finalize this match and award the Player of the Match honors. Stats will be permanently saved to your profile career record.
          </p>

          <div className="bg-background/80 p-4 rounded-xl border border-border text-center">
            <span className="text-xs font-bold text-accent uppercase">Final Score</span>
            <div className="text-3xl font-black font-mono text-text-primary my-1">
              {activeMatch?.teamAName} {activeMatch?.teamAScore} - {activeMatch?.teamBScore} {activeMatch?.teamBName}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary uppercase tracking-wider mb-1.5">
              ⭐ Player of the Match (POTM)
            </label>
            <Select
              value={selectedPotm}
              onChange={(val) => setSelectedPotm(val as string)}
              options={[
                { value: '', label: 'No POTM selected' },
                ...(activeMatch?.players?.map((p) => ({
                  value: p.name,
                  label: `[${p.team === 'TEAM_A' ? activeMatch.teamAName : activeMatch.teamBName}] #${p.jerseyNumber || ''} ${p.name} ${p.isUser ? '⭐ (You)' : ''}`,
                })) || []),
              ]}
            />
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setEndMatchModalOpen(false)}>
              Back to Match
            </Button>
            <Button variant="accent" size="sm" onClick={handleFinishMatch} className="font-bold px-5">
              Confirm & Save Match
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
