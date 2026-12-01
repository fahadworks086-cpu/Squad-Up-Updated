import React, { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../stores/authStore';
import { tournamentsApi, playersApi, chatApi, paymentsApi } from '../../services/api';
import { triggerHaptic } from '../../lib/native';
import { formatCurrency } from '../../lib/utils';
import {
  Trophy,
  Users,
  Search,
  Zap,
  MapPin,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Phone,
  Mail,
  X,
  ArrowUpRight,
  Shield,
  Sparkles,
  MessageSquare,
  CreditCard,
  Clock,
  AlertCircle
} from 'lucide-react';

const FUTSAL_POSITIONS = [
  { id: 'ALL', label: 'All', icon: '⚽' },
  { id: 'GK', label: 'GK', icon: '🧤', desc: 'Goalkeeper' },
  { id: 'FIX', label: 'FIX', icon: '🛡️', desc: 'Fixo (Def)' },
  { id: 'ALA-L', label: 'ALA-L', icon: '⚡', desc: 'Left Wing' },
  { id: 'ALA-R', label: 'ALA-R', icon: '⚡', desc: 'Right Wing' },
  { id: 'PIV', label: 'PIV', icon: '🎯', desc: 'Pivot (Str)' },
  { id: 'UNI', label: 'UNI', icon: '🔄', desc: 'Universal' },
];

const CATEGORY_FILTERS = [
  { id: 'ALL', label: 'All Players' },
  { id: 'TOP_RATED', label: '⭐ Top Rated (85+)' },
  { id: 'FREE_AGENTS', label: '🆓 Free Agents' },
  { id: 'VERIFIED', label: '✅ Verified' },
  { id: 'CAPTAINS', label: '👑 Captains' },
];

// Helper to compute FIFA attributes from position and stats
function computeFifaAttributes(player: any) {
  const pos = (player.position || 'PIV').toUpperCase();
  const goals = player.stats?.goals || 0;
  const assists = player.stats?.assists || 0;
  const ratingNum = parseFloat(player.stats?.avgRating || '8.5');

  let baseOvr = isNaN(ratingNum) ? 84 : Math.min(99, Math.max(75, Math.round(ratingNum * 10)));
  if (goals > 5) baseOvr = Math.min(99, baseOvr + 3);
  if (assists > 5) baseOvr = Math.min(99, baseOvr + 2);

  let pac = 82, sho = 80, pas = 78, dri = 84, def = 65, phy = 75;

  if (pos.includes('GK')) {
    pac = 78; sho = 60; pas = 75; dri = 72; def = 90; phy = 84;
  } else if (pos.includes('FIX')) {
    pac = 80; sho = 72; pas = 82; dri = 79; def = 89; phy = 86;
  } else if (pos.includes('ALA')) {
    pac = 91; sho = 82; pas = 84; dri = 88; def = 68; phy = 74;
  } else if (pos.includes('PIV')) {
    pac = 86; sho = 91; pas = 79; dri = 85; def = 60; phy = 82;
  } else {
    pac = 84; sho = 80; pas = 82; dri = 83; def = 76; phy = 79;
  }

  return { ovr: baseOvr, pac, sho, pas, dri, def, phy };
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPosition, setSelectedPosition] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<'rating' | 'goals' | 'name'>('rating');

  // Player Details Inspection Modal
  const [selectedPlayer, setSelectedPlayer] = useState<any | null>(null);

  // ----------------------------------------------------
  // Queries
  // ----------------------------------------------------
  const { data: tournamentsResponse, isLoading: isLoadingTournaments } = useQuery({
    queryKey: ['tournaments'],
    queryFn: async () => {
      const res = await tournamentsApi.getAll();
      return res.data || [];
    },
  });

  const { data: playersResponse, isLoading: isLoadingPlayers } = useQuery({
    queryKey: ['players'],
    queryFn: async () => {
      const res = await playersApi.getAll();
      return res.data || [];
    },
  });

  const tournaments: any[] = Array.isArray(tournamentsResponse) ? tournamentsResponse : [];
  const players: any[] = Array.isArray(playersResponse) ? playersResponse : [];

  // Filter Upcoming Tournaments
  const upcomingTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      const isStatusUpcoming =
        t.status === 'REGISTRATION_OPEN' ||
        t.status === 'PUBLISHED' ||
        t.status === 'IN_PROGRESS' ||
        t.status === 'DRAFT';

      const isDateUpcoming = !t.startDate || new Date(t.startDate) >= new Date(Date.now() - 86400000);
      return isStatusUpcoming && isDateUpcoming;
    });
  }, [tournaments]);

  // Filter and Sort Players
  const filteredPlayers = useMemo(() => {
    return players
      .filter((p) => {
        // Search filter
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          const matchesName = p.name?.toLowerCase().includes(query);
          const matchesCity = p.city?.toLowerCase().includes(query);
          const matchesTeam = p.team?.name?.toLowerCase().includes(query);
          const matchesJersey = String(p.jerseyNumber) === query.replace('#', '');
          if (!matchesName && !matchesCity && !matchesTeam && !matchesJersey) {
            return false;
          }
        }

        // Position filter
        if (selectedPosition !== 'ALL') {
          const pos = (p.position || '').toUpperCase();
          if (selectedPosition === 'GK' && !pos.includes('GK')) return false;
          if (selectedPosition === 'FIX' && !pos.includes('FIX')) return false;
          if (selectedPosition === 'ALA-L' && !pos.includes('ALA') && !pos.includes('ALA_L')) return false;
          if (selectedPosition === 'ALA-R' && !pos.includes('ALA') && !pos.includes('ALA_R')) return false;
          if (selectedPosition === 'PIV' && !pos.includes('PIV')) return false;
          if (selectedPosition === 'UNI' && !pos.includes('UNI')) return false;
        }

        // Category filter
        if (selectedCategory === 'TOP_RATED') {
          const attrs = computeFifaAttributes(p);
          if (attrs.ovr < 85) return false;
        } else if (selectedCategory === 'FREE_AGENTS') {
          if (p.team && p.team.name) return false;
        } else if (selectedCategory === 'VERIFIED') {
          if (!p.isVerified) return false;
        } else if (selectedCategory === 'CAPTAINS') {
          if (p.role !== 'CAPTAIN' && p.role !== 'SUPER_ADMIN' && p.role !== 'ADMIN') return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') {
          const ovrA = computeFifaAttributes(a).ovr;
          const ovrB = computeFifaAttributes(b).ovr;
          return ovrB - ovrA;
        } else if (sortBy === 'goals') {
          return (b.stats?.goals || 0) - (a.stats?.goals || 0);
        } else {
          return (a.name || '').localeCompare(b.name || '');
        }
      });
  }, [players, searchQuery, selectedPosition, selectedCategory, sortBy]);

  const { data: userPayments } = useQuery({
    queryKey: ['payments', user?.id],
    queryFn: async () => {
      const res = await paymentsApi.getAll();
      return res.data || [];
    },
    enabled: !!user && user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN',
  });

  const pendingPayments = useMemo(() => {
    if (!Array.isArray(userPayments)) return [];
    return userPayments.filter((p: any) => p.status === 'PENDING');
  }, [userPayments]);

  const totalPendingAmount = useMemo(() => {
    return pendingPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0);
  }, [pendingPayments]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 sm:space-y-6 pb-20">
      {/* Pending Payments Alert for Mobile App / Registered Players */}
      {pendingPayments.length > 0 && (
        <div 
          onClick={() => {
            triggerHaptic('medium');
            navigate('/payments');
          }}
          className="w-full p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-warning/20 via-warning/10 to-surface border border-warning/50 hover:border-warning text-text-primary shadow-lg flex items-center justify-between gap-3 cursor-pointer transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-warning/20 border border-warning/40 flex items-center justify-center text-warning shrink-0">
              <Clock size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-black text-warning uppercase tracking-wider">
                  Payment Due ({pendingPayments.length})
                </span>
                <span className="text-[10px] bg-warning/20 text-warning px-1.5 py-0.2 rounded-md font-bold">Action Required</span>
              </div>
              <p className="text-[11px] sm:text-xs text-text-secondary truncate mt-0.5">
                Pay <strong className="text-accent">PKR {totalPendingAmount.toLocaleString()}</strong> at least 2 days before kickoff to confirm your squad entry.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs font-bold text-accent shrink-0">
            <span className="hidden xs:inline">Pay &amp; Upload</span>
            <ChevronRight size={16} />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. UPCOMING TOURNAMENTS HORIZONTAL CONTAINER (ONLY IF ANY EXIST) */}
      {/* ========================================================================= */}
      {!isLoadingTournaments && upcomingTournaments.length > 0 && (
        <section className="w-full space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Trophy size={15} className="text-accent shrink-0" />
              <h2 className="text-xs sm:text-sm md:text-base font-black text-text-primary tracking-tight">
                Upcoming Tournaments
              </h2>
              <span className="px-1.5 py-0.5 rounded-full bg-accent/15 border border-accent/30 text-accent font-bold text-[10px] sm:text-xs">
                {upcomingTournaments.length}
              </span>
            </div>
            <Link
              to="/tournaments"
              className="text-[11px] sm:text-xs font-semibold text-accent hover:underline flex items-center gap-0.5"
            >
              <span>View All</span>
              <ChevronRight size={12} />
            </Link>
          </div>

          {/* Horizontal Scroll Row */}
          <div className="w-full flex gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1 pt-0.5 snap-x snap-mandatory">
            {upcomingTournaments.map((tournament) => {
              const isRegOpen = tournament.status === 'REGISTRATION_OPEN';
              return (
                <div
                  key={tournament.id}
                  onClick={() => navigate(`/tournaments`)}
                  className="w-[230px] xs:w-[260px] sm:w-[300px] shrink-0 p-3 sm:p-4 rounded-2xl border border-border bg-gradient-to-br from-surface via-surface-elevated to-surface hover:border-accent/50 transition-all cursor-pointer shadow-md snap-start flex flex-col justify-between select-none"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md border ${
                          isRegOpen
                            ? 'bg-accent/15 border-accent/40 text-accent'
                            : 'bg-surface border-border text-text-secondary'
                        }`}
                      >
                        {isRegOpen ? '🟢 Reg Open' : tournament.status?.replace('_', ' ') || 'Scheduled'}
                      </span>
                      <span className="text-[9px] font-mono text-text-secondary">
                        {tournament.format || '5v5 Futsal'}
                      </span>
                    </div>

                    <h3 className="text-xs sm:text-sm font-black text-text-primary truncate">
                      {tournament.name}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[10px] text-text-secondary mt-1 truncate">
                      <MapPin size={10} className="text-accent shrink-0" />
                      <span className="truncate">{tournament.venue || tournament.community?.city || 'Lahore'}</span>
                      <span>•</span>
                      <span>{tournament.startDate ? new Date(tournament.startDate).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'TBD'}</span>
                    </div>
                  </div>

                  <div className="pt-2 mt-2 border-t border-border/50 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[8px] text-text-secondary block uppercase font-mono">Prize Pool</span>
                      <span className="font-extrabold text-accent font-mono text-[11px] sm:text-xs">
                        {tournament.prizePool > 0 ? formatCurrency(tournament.prizePool) : 'Trophies & Medals'}
                      </span>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isRegOpen) {
                          navigate(`/tournaments/${tournament.id}/register`);
                        } else {
                          navigate(`/tournaments`);
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-accent text-background text-[10px] sm:text-[11px] font-extrabold shadow-xs active:scale-95 transition-transform"
                    >
                      {isRegOpen ? 'Register' : 'Details'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ========================================================================= */}
      {/* 2. PLAYER PASSPORT DISCOVERY & FILTER CONTROLS */}
      {/* ========================================================================= */}
      <section className="w-full space-y-2.5 sm:space-y-3.5">
        {/* Header Title + Quick Match Button */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Users size={16} className="text-accent shrink-0" />
              <h1 className="text-sm sm:text-lg md:text-xl font-black text-text-primary tracking-tight truncate">
                Player Passports
              </h1>
            </div>
            <p className="text-[10px] sm:text-xs text-text-secondary truncate">
              EA FC style player passports & futsal skills breakdown
            </p>
          </div>

          <Link
            to="/quick-match"
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-accent text-background font-black text-[10px] sm:text-xs shadow-md shadow-accent/20 shrink-0 active:scale-95 transition-transform"
          >
            <Zap size={12} className="fill-background sm:w-3.5 sm:h-3.5" />
            <span>Quick Match</span>
          </Link>
        </div>

        {/* Filter Controls Box */}
        <div className="w-full bg-surface/95 p-2.5 sm:p-3.5 rounded-2xl border border-border shadow-md space-y-2">
          {/* Search Input */}
          <div className="relative w-full">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search player, city, team, jersey #..."
              className="w-full bg-background border border-border/80 rounded-xl pl-8 pr-8 py-1.5 sm:py-2 text-xs text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary p-0.5"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* 2 Selectors on Mobile */}
          <div className="grid grid-cols-2 gap-2 w-full">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-background border border-border/80 text-[10px] sm:text-xs font-semibold rounded-xl px-2 py-1.5 text-text-primary focus:outline-none focus:border-accent truncate"
            >
              {CATEGORY_FILTERS.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full bg-background border border-border/80 text-[10px] sm:text-xs font-semibold rounded-xl px-2 py-1.5 text-text-primary focus:outline-none focus:border-accent truncate"
            >
              <option value="rating">Rating (OVR)</option>
              <option value="goals">Top Goals</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>

          {/* Position Pills (Horizontal Touch Swipe) */}
          <div className="w-full flex gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar py-0.5 pt-1 border-t border-border/40">
            {FUTSAL_POSITIONS.map((pos) => {
              const isSelected = selectedPosition === pos.id;
              return (
                <button
                  key={pos.id}
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedPosition(pos.id);
                  }}
                  className={`px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold whitespace-nowrap border transition-all shrink-0 active:scale-95 ${
                    isSelected
                      ? 'bg-accent text-background border-accent shadow-xs'
                      : 'bg-background border-border/70 text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {pos.icon ? `${pos.icon} ${pos.label}` : pos.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Counter */}
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-text-secondary px-0.5">
          <span>
            Showing <strong className="text-accent">{filteredPlayers.length}</strong> player passports
          </span>
          {(searchQuery || selectedPosition !== 'ALL' || selectedCategory !== 'ALL') && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedPosition('ALL');
                setSelectedCategory('ALL');
              }}
              className="text-text-secondary hover:text-accent underline text-[10px]"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* ========================================================================= */}
        {/* 3. PLAYERS GRID: MOBILE 2-COLUMN EA FC PASSPORT CARDS */}
        {/* ========================================================================= */}
        {isLoadingPlayers ? (
          <div className="text-center py-16 text-text-secondary text-xs">
            <div className="w-7 h-7 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            Loading player passports...
          </div>
        ) : filteredPlayers.length === 0 ? (
          <Card className="p-8 text-center border-border bg-surface">
            <Users size={32} className="mx-auto text-text-secondary opacity-40 mb-2" />
            <h3 className="font-bold text-xs sm:text-sm text-text-primary mb-1">No Players Found</h3>
            <p className="text-[11px] text-text-secondary mb-3">Try clearing filters or search query.</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedPosition('ALL');
                setSelectedCategory('ALL');
              }}
              className="text-xs"
            >
              Reset Filters
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 xs:gap-2.5 sm:gap-4">
            {filteredPlayers.map((player) => {
              const attrs = computeFifaAttributes(player);

              return (
                <div
                  key={player.id}
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedPlayer(player);
                  }}
                  className="group relative bg-gradient-to-b from-[#181F2A] via-[#0F141C] to-[#0A0D12] border border-[#2D3748] hover:border-accent/70 active:border-accent rounded-2xl p-2 xs:p-2.5 sm:p-3.5 shadow-lg transition-all cursor-pointer select-none active:scale-95 flex flex-col justify-between overflow-hidden"
                >
                  {/* Subtle Top Glowing Line */}
                  <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-accent/60 to-transparent" />

                  {/* Card Top: OVR, Position, Jersey, City */}
                  <div className="relative z-10 flex items-start justify-between border-b border-border/40 pb-1 xs:pb-1.5">
                    <div className="text-left">
                      <span className="text-xl xs:text-2xl sm:text-3xl font-black text-accent tracking-tighter block leading-none">
                        {attrs.ovr}
                      </span>
                      <span className="text-[8px] xs:text-[9px] sm:text-[10px] font-mono font-extrabold text-text-secondary uppercase block mt-0.5">
                        {player.position || 'PIV'}
                      </span>
                    </div>

                    <div className="text-right font-mono">
                      <span className="text-[11px] xs:text-xs sm:text-sm font-black text-accent/90 block">
                        #{player.jerseyNumber || 10}
                      </span>
                      <span className="text-[7px] xs:text-[8px] sm:text-[9px] text-text-secondary truncate block max-w-[45px] xs:max-w-[60px] sm:max-w-[80px]">
                        {player.city || 'Lahore'}
                      </span>
                    </div>
                  </div>

                  {/* Card Center: Avatar */}
                  <div className="relative z-10 my-1.5 xs:my-2 sm:my-3 flex justify-center">
                    {player.photo ? (
                      <div className="w-12 h-12 xs:w-14 xs:h-14 sm:w-16 sm:h-16 rounded-xl border border-accent/40 overflow-hidden shadow-xs bg-surface-elevated">
                        <img src={player.photo} alt={player.name} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className="w-12 h-12 xs:w-14 xs:h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br from-surface-elevated to-surface border border-accent/30 flex items-center justify-center text-sm xs:text-base sm:text-xl font-black text-accent shadow-xs">
                        {player.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}
                      </div>
                    )}
                  </div>

                  {/* Player Name & Team */}
                  <div className="relative z-10 bg-surface/90 rounded-xl p-1 xs:p-1.5 sm:p-2 mb-1 xs:mb-1.5 border border-border/40 text-center">
                    <div className="flex items-center justify-center gap-0.5 min-w-0">
                      <h3 className="text-[10px] xs:text-[11px] sm:text-xs font-black text-text-primary truncate uppercase tracking-tight">
                        {player.name}
                      </h3>
                      {player.isVerified && (
                        <CheckCircle2 size={9} className="text-accent shrink-0 sm:w-2.5 sm:h-2.5" />
                      )}
                    </div>
                    <p className="text-[8px] xs:text-[9px] sm:text-[10px] font-semibold text-accent truncate mt-0.5">
                      {player.team?.name || 'Free Agent'}
                    </p>
                  </div>

                  {/* 6-Skill Attribute Strip (2 rows x 3 columns) */}
                  <div className="relative z-10 grid grid-cols-3 gap-0.5 p-1 rounded-lg bg-black/50 border border-white/5 text-center font-mono">
                    <div>
                      <span className="text-[7px] text-text-secondary block leading-none">PAC</span>
                      <span className="text-[9px] xs:text-[10px] sm:text-xs font-bold text-white">{attrs.pac}</span>
                    </div>
                    <div>
                      <span className="text-[7px] text-text-secondary block leading-none">SHO</span>
                      <span className="text-[9px] xs:text-[10px] sm:text-xs font-bold text-white">{attrs.sho}</span>
                    </div>
                    <div>
                      <span className="text-[7px] text-text-secondary block leading-none">PAS</span>
                      <span className="text-[9px] xs:text-[10px] sm:text-xs font-bold text-white">{attrs.pas}</span>
                    </div>
                    <div>
                      <span className="text-[7px] text-text-secondary block leading-none">DRI</span>
                      <span className="text-[9px] xs:text-[10px] sm:text-xs font-bold text-white">{attrs.dri}</span>
                    </div>
                    <div>
                      <span className="text-[7px] text-text-secondary block leading-none">DEF</span>
                      <span className="text-[9px] xs:text-[10px] sm:text-xs font-bold text-white">{attrs.def}</span>
                    </div>
                    <div>
                      <span className="text-[7px] text-text-secondary block leading-none">PHY</span>
                      <span className="text-[9px] xs:text-[10px] sm:text-xs font-bold text-white">{attrs.phy}</span>
                    </div>
                  </div>

                  {/* Passport Footer Tag */}
                  <div className="mt-1 xs:mt-1.5 pt-1 border-t border-border/30 flex items-center justify-between text-[7px] xs:text-[8px] font-mono text-text-secondary relative z-10">
                    <span className="truncate">#{player.id?.substring(0, 4).toUpperCase()}</span>
                    <span className="text-accent font-bold flex items-center gap-0.5">
                      Inspect <ArrowUpRight size={8} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ========================================================================= */}
      {/* 4. PLAYER PASSPORT INSPECTION MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={!!selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
        title="🏆 Player Passport Card"
        size="lg"
      >
        {selectedPlayer && (
          <div className="space-y-4 pt-1 max-h-[75vh] overflow-y-auto pr-0.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Left Mini FIFA Card View */}
              <div className="md:col-span-5 flex justify-center">
                <div className="w-[190px] xs:w-[210px] bg-gradient-to-b from-[#181F2A] to-[#0A0D12] border border-accent/50 rounded-2xl p-3 text-center shadow-xl relative overflow-hidden">
                  <div className="flex justify-between items-start border-b border-border/50 pb-1.5">
                    <div className="text-left">
                      <span className="text-2xl font-black text-accent block leading-none">
                        {computeFifaAttributes(selectedPlayer).ovr}
                      </span>
                      <span className="text-[9px] font-bold text-text-primary uppercase font-mono">
                        {selectedPlayer.position || 'PIV'}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-accent">#{selectedPlayer.jerseyNumber || 10}</span>
                  </div>

                  <div className="my-2.5 flex justify-center">
                    {selectedPlayer.photo ? (
                      <img
                        src={selectedPlayer.photo}
                        alt={selectedPlayer.name}
                        className="w-16 h-16 rounded-xl object-cover border border-accent/40"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-surface border border-accent/30 flex items-center justify-center text-xl font-black text-accent">
                        {selectedPlayer.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <h4 className="font-black text-xs text-text-primary uppercase truncate">{selectedPlayer.name}</h4>
                  <p className="text-[10px] text-accent font-semibold truncate">{selectedPlayer.team?.name || 'Free Agent'}</p>

                  <div className="grid grid-cols-3 gap-0.5 mt-2 p-1 rounded-lg bg-surface/70 border border-border/40 text-[9px] font-mono font-bold">
                    <div><span className="text-text-secondary block text-[7px]">PAC</span>{computeFifaAttributes(selectedPlayer).pac}</div>
                    <div><span className="text-text-secondary block text-[7px]">SHO</span>{computeFifaAttributes(selectedPlayer).sho}</div>
                    <div><span className="text-text-secondary block text-[7px]">PAS</span>{computeFifaAttributes(selectedPlayer).pas}</div>
                    <div><span className="text-text-secondary block text-[7px]">DRI</span>{computeFifaAttributes(selectedPlayer).dri}</div>
                    <div><span className="text-text-secondary block text-[7px]">DEF</span>{computeFifaAttributes(selectedPlayer).def}</div>
                    <div><span className="text-text-secondary block text-[7px]">PHY</span>{computeFifaAttributes(selectedPlayer).phy}</div>
                  </div>
                </div>
              </div>

              {/* Right Detailed Stats & Bio */}
              <div className="md:col-span-7 space-y-2.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-background/80 p-2 rounded-xl border border-border">
                    <span className="text-[9px] text-text-secondary block">City & Country</span>
                    <span className="font-bold text-text-primary text-[11px] truncate block">{selectedPlayer.city || 'Lahore'}, PK</span>
                  </div>
                  <div className="bg-background/80 p-2 rounded-xl border border-border">
                    <span className="text-[9px] text-text-secondary block">Preferred Foot</span>
                    <span className="font-bold text-text-primary text-[11px]">{selectedPlayer.preferredFoot || 'Right'}</span>
                  </div>
                  <div className="bg-background/80 p-2 rounded-xl border border-border">
                    <span className="text-[9px] text-text-secondary block">Height / Weight</span>
                    <span className="font-bold text-text-primary text-[11px]">{selectedPlayer.height || 175}cm • {selectedPlayer.weight || 70}kg</span>
                  </div>
                  <div className="bg-background/80 p-2 rounded-xl border border-border">
                    <span className="text-[9px] text-text-secondary block">Career Stats</span>
                    <span className="font-bold text-accent text-[11px]">{selectedPlayer.stats?.goals || 0} G / {selectedPlayer.stats?.assists || 0} A</span>
                  </div>
                </div>

                {/* Bio */}
                <div className="bg-background/80 p-2.5 rounded-xl border border-border">
                  <span className="text-[9px] text-text-secondary font-bold uppercase block mb-0.5">Player Bio</span>
                  <p className="text-[11px] text-text-primary italic line-clamp-2">
                    {selectedPlayer.bio || 'Active futsal player competing in local tournaments.'}
                  </p>
                </div>

                {/* Direct Message (DM) & Contact Actions */}
                <div className="space-y-2 pt-1">
                  {/* Primary In-App DM Action Button */}
                  {user?.id !== selectedPlayer.id ? (
                    <button
                      onClick={async () => {
                        triggerHaptic('medium');
                        try {
                          const res = await chatApi.getOrCreateDirect(selectedPlayer.id);
                          const convoId = res.data?.conversation?.id;
                          setSelectedPlayer(null);
                          if (convoId) {
                            navigate(`/inbox?conversationId=${convoId}`);
                          } else {
                            navigate('/inbox');
                          }
                        } catch (err) {
                          console.error('Failed to start chat:', err);
                          navigate('/inbox');
                        }
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-accent to-[#00DC58] text-background text-xs font-black shadow-md shadow-accent/20 hover:brightness-110 active:scale-95 transition-all"
                    >
                      <MessageSquare size={14} className="fill-background" />
                      <span>Send Direct Message (DM)</span>
                    </button>
                  ) : (
                    <div className="w-full text-center py-2 px-3 rounded-xl bg-surface border border-border text-[11px] text-text-secondary font-semibold">
                      This is your player passport
                    </div>
                  )}

                  {/* Secondary WhatsApp & Email Actions */}
                  <div className="flex items-center gap-2">
                    {selectedPlayer.email && (
                      <a
                        href={`mailto:${selectedPlayer.email}`}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 px-3 rounded-xl bg-surface border border-border hover:border-accent/40 text-xs font-semibold text-text-primary transition-all active:scale-95"
                      >
                        <Mail size={12} className="text-accent" />
                        <span>Email</span>
                      </a>
                    )}
                    {selectedPlayer.phone && (
                      <a
                        href={`https://wa.me/${selectedPlayer.phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 px-3 rounded-xl bg-[#25D366]/15 border border-[#25D366]/40 text-[#25D366] text-xs font-bold transition-all active:scale-95"
                      >
                        <Phone size={12} />
                        <span>WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
