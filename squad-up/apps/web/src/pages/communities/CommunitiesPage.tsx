import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clubsApi, chatApi } from '../../services/api';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { triggerHaptic } from '../../lib/native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { 
  Plus, 
  MapPin, 
  Trash2, 
  Edit2, 
  Users, 
  MessageSquare, 
  Shield, 
  Trophy, 
  Sparkles, 
  Search, 
  Crown, 
  UserCheck, 
  X
} from 'lucide-react';

const PRESET_CRESTS = [
  '⚽', '🛡️', '⚡', '🦅', '🦁', '🔥', '🏆', '⭐', '🐺', '🐉', '🌪️', '⚔️'
];

export default function CommunitiesPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({ 
    name: '', 
    city: 'Lahore', 
    country: 'Pakistan', 
    description: '',
    logo: '⚽'
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'all' | 'my-clubs'>('all');
  
  // Members Modal state
  const [selectedClubForMembers, setSelectedClubForMembers] = useState<any | null>(null);

  // Fetch all clubs
  const { data: response, isLoading } = useQuery({
    queryKey: ['clubs'],
    queryFn: async () => {
      const res: any = await clubsApi.getAll();
      return res.data || res || [];
    }
  });
  
  const clubsList: any[] = Array.isArray(response) ? response : (response?.data || []);

  // Fetch members for modal
  const { data: membersResponse, isLoading: isLoadingMembers } = useQuery({
    queryKey: ['club-members', selectedClubForMembers?.id],
    queryFn: async () => {
      if (!selectedClubForMembers?.id) return [];
      const res: any = await clubsApi.getMembers(selectedClubForMembers.id);
      return res.data || res || [];
    },
    enabled: !!selectedClubForMembers?.id
  });

  const clubMembers: any[] = Array.isArray(membersResponse) ? membersResponse : (membersResponse?.data || []);

  // Filtered clubs
  const filteredClubs = useMemo(() => {
    return clubsList.filter((club: any) => {
      const isMyClub = club.createdById === user?.id || club.members?.some((m: any) => m.userId === user?.id);
      if (activeTab === 'my-clubs' && !isMyClub) return false;

      if (selectedCityFilter !== 'ALL' && club.city?.toLowerCase() !== selectedCityFilter.toLowerCase()) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = club.name?.toLowerCase().includes(q);
        const matchCity = club.city?.toLowerCase().includes(q);
        const matchDesc = club.description?.toLowerCase().includes(q);
        if (!matchName && !matchCity && !matchDesc) return false;
      }

      return true;
    });
  }, [clubsList, activeTab, selectedCityFilter, searchQuery, user?.id]);

  // Create / Update Mutation
  const saveClubMutation = useMutation({
    mutationFn: (data: any) => editId ? clubsApi.update(editId, data) : clubsApi.create(data),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['clubs'] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      triggerHaptic('medium');

      const isEditing = Boolean(editId);
      addToast({ 
        type: 'success', 
        title: isEditing ? 'Club updated successfully' : '🏆 Club created & live group chat generated!' 
      });

      setIsModalOpen(false);
      setFormData({ name: '', city: 'Lahore', country: 'Pakistan', description: '', logo: '⚽' });
      setEditId(null);
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to save club. Please check the details.' });
    }
  });

  // Join Club Mutation
  const joinClubMutation = useMutation({
    mutationFn: async (clubId: string) => {
      return clubsApi.join(clubId);
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['clubs'] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      triggerHaptic('success');
      addToast({ 
        type: 'success', 
        title: '⚽ Registered in club & added to live group chat!' 
      });

      const convoId = res?.data?.conversationId || res?.conversationId;
      if (convoId) {
        navigate(`/inbox?conversationId=${convoId}`);
      }
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to join club.' });
    }
  });

  // Leave Club Mutation
  const leaveClubMutation = useMutation({
    mutationFn: (clubId: string) => clubsApi.leave(clubId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clubs'] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      triggerHaptic('light');
      addToast({ type: 'success', title: 'Left the club' });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to leave club.' });
    }
  });

  // Delete Club Mutation
  const deleteClubMutation = useMutation({
    mutationFn: (id: string) => clubsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clubs'] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      triggerHaptic('medium');
      addToast({ type: 'success', title: 'Club deleted' });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to delete club' });
    }
  });

  // Open Live Group Chat directly
  const handleOpenClubChat = async (clubId: string) => {
    triggerHaptic('light');
    try {
      const res: any = await clubsApi.getClubChat(clubId);
      const convoId = res?.data?.conversationId || res?.conversationId;
      if (convoId) {
        navigate(`/inbox?conversationId=${convoId}`);
      } else {
        navigate('/inbox');
      }
    } catch (err) {
      console.error('Failed to open club chat:', err);
      navigate('/inbox');
    }
  };

  const handleEdit = (club: any) => {
    setFormData({ 
      name: club.name, 
      city: club.city || 'Lahore', 
      country: club.country || 'Pakistan', 
      description: club.description || '',
      logo: club.logo || '⚽'
    });
    setEditId(club.id);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    saveClubMutation.mutate(formData);
  };

  const cities = ['ALL', 'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad'];

  return (
    <div className="space-y-4 sm:space-y-6 md:space-y-8 w-full max-w-7xl mx-auto pb-20 sm:pb-12 px-0 min-w-0">
      {/* ========================================================================= */}
      {/* 1. HERO BANNER & HEADER */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-surface-elevated via-surface to-background border border-border p-4 sm:p-6 md:p-8 shadow-xl w-full min-w-0 box-border">
        <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-accent/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -top-12 w-64 h-64 bg-accent/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 sm:gap-6 w-full min-w-0">
          <div className="space-y-1.5 sm:space-y-2 w-full md:max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-0.5 sm:py-1 rounded-full bg-accent/10 border border-accent/30 text-accent text-[11px] sm:text-xs font-bold tracking-wide">
              <Shield size={12} className="sm:w-3.5 sm:h-3.5 flex-shrink-0" />
              <span className="truncate">SquadUp Football & Futsal Clubs</span>
            </div>
            <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-text-primary tracking-tight break-words">
              Build Your Club & Chat Live
            </h1>
            <p className="text-text-secondary text-xs sm:text-sm leading-relaxed break-words">
              Create a club or register to join. Each club features a dedicated <strong className="text-accent">Live Group Chat</strong> where members coordinate matches, tactics, and tournaments.
            </p>
          </div>

          <Button 
            variant="accent" 
            size="md"
            className="w-full md:w-auto font-bold h-11 sm:h-12 px-5 flex items-center justify-center gap-2 shadow-lg shadow-accent/20 active:scale-95 text-xs sm:text-sm rounded-xl sm:rounded-2xl flex-shrink-0" 
            onClick={() => {
              triggerHaptic('medium');
              setFormData({ name: '', city: 'Lahore', country: 'Pakistan', description: '', logo: '⚽' });
              setEditId(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={18} className="flex-shrink-0" />
            <span>Create New Club</span>
          </Button>
        </div>

        {/* Filter Tabs & Search Bar */}
        <div className="mt-5 sm:mt-8 pt-4 sm:pt-6 border-t border-border/60 flex flex-col sm:flex-row gap-3 sm:gap-4 justify-between items-stretch sm:items-center w-full min-w-0">
          {/* Segmented Control Tabs */}
          <div className="grid grid-cols-2 sm:flex sm:w-auto w-full bg-background/90 p-1 rounded-xl sm:rounded-2xl border border-border/80 min-w-0">
            <button
              onClick={() => {
                triggerHaptic('light');
                setActiveTab('all');
              }}
              className={`px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl text-xs font-bold transition-all text-center truncate ${
                activeTab === 'all'
                  ? 'bg-accent text-background shadow-md'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              All Clubs ({clubsList.length})
            </button>
            <button
              onClick={() => {
                triggerHaptic('light');
                setActiveTab('my-clubs');
              }}
              className={`px-3 sm:px-4 py-2 rounded-lg sm:rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 text-center truncate ${
                activeTab === 'my-clubs'
                  ? 'bg-accent text-background shadow-md'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Users size={13} className="flex-shrink-0" />
              <span className="truncate">My Clubs</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:max-w-xs md:max-w-md min-w-0">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary flex-shrink-0 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search club, city, play style..."
              className="w-full bg-background/90 border border-border/80 rounded-xl sm:rounded-2xl pl-9 pr-8 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent min-w-0"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary p-0.5"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* City Filter Chips */}
        <div className="mt-3 sm:mt-4 w-full min-w-0 overflow-x-auto no-scrollbar overscroll-contain pb-1">
          <div className="flex gap-1.5 w-max min-w-full">
            {cities.map((city) => (
              <button
                key={city}
                onClick={() => {
                  triggerHaptic('light');
                  setSelectedCityFilter(city);
                }}
                className={`px-3 py-1 rounded-lg sm:rounded-xl text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 ${
                  selectedCityFilter === city
                    ? 'bg-surface-elevated text-accent border border-accent/40 shadow-xs'
                    : 'bg-background/70 text-text-secondary hover:text-text-primary border border-border/50'
                }`}
              >
                {city === 'ALL' ? '🌍 All Cities' : `📍 ${city}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. CLUBS GRID */}
      {/* ========================================================================= */}
      {isLoading ? (
        <div className="text-center py-16 text-text-secondary space-y-3">
          <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs">Loading clubs & live chats...</p>
        </div>
      ) : filteredClubs.length === 0 ? (
        <div className="text-center py-16 space-y-4 bg-surface/50 border border-border/60 rounded-2xl sm:rounded-3xl p-6 sm:p-8 w-full min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-surface-elevated border border-accent/30 mx-auto flex items-center justify-center text-accent shadow-md">
            <Shield size={28} />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-text-primary">No Clubs Found</h3>
            <p className="text-xs text-text-secondary mt-1 max-w-sm mx-auto">
              {activeTab === 'my-clubs'
                ? "You haven't joined or created any clubs yet. Join an existing club or create your own!"
                : "No clubs match your current search filters. Be the first to start a club in your city!"}
            </p>
          </div>
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setFormData({ name: '', city: 'Lahore', country: 'Pakistan', description: '', logo: '⚽' });
              setEditId(null);
              setIsModalOpen(true);
            }}
            className="font-bold text-xs"
          >
            <Plus size={14} className="mr-1" />
            Create Club Now
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 w-full min-w-0">
          {filteredClubs.map((club: any) => {
            const isOwner = club.createdById === user?.id;
            const isMember = isOwner || club.members?.some((m: any) => m.userId === user?.id);
            const memberCount = club.memberCount || club.members?.length || 1;
            const tournamentCount = club._count?.tournaments || club.tournaments?.length || 0;

            return (
              <div
                key={club.id}
                className="group rounded-2xl sm:rounded-3xl bg-surface border border-border hover:border-accent/50 p-4 sm:p-5 transition-all duration-200 shadow-md hover:shadow-xl flex flex-col justify-between relative overflow-hidden w-full min-w-0 box-border"
              >
                {/* Top Glowing Accent Line */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-accent/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

                <div className="w-full min-w-0">
                  {/* Top Bar: Crest, Status Badge & Actions */}
                  <div className="flex justify-between items-start gap-2.5 w-full min-w-0">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      {/* Club Crest / Avatar */}
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-surface-elevated border border-accent/30 flex items-center justify-center text-xl sm:text-2xl shadow-md flex-shrink-0 group-hover:scale-105 group-hover:border-accent transition-all overflow-hidden">
                        {club.logo?.startsWith('http') ? (
                          <img src={club.logo} alt={club.name} className="w-full h-full object-cover rounded-xl sm:rounded-2xl" />
                        ) : (
                          <span>{club.logo || '⚽'}</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-base font-black text-text-primary group-hover:text-accent transition-colors leading-tight truncate">
                          {club.name}
                        </h3>
                        <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-text-secondary mt-0.5 truncate">
                          <MapPin size={11} className="text-accent flex-shrink-0" />
                          <span className="truncate">{club.city || 'Lahore'}, {club.country || 'Pakistan'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Member Status Badge */}
                    <div className="flex-shrink-0">
                      {isOwner ? (
                        <span className="px-2 py-0.5 rounded-full bg-accent/15 border border-accent/40 text-accent text-[9px] sm:text-[10px] font-black flex items-center gap-1 shadow-xs">
                          <Crown size={10} className="flex-shrink-0" />
                          <span>Owner</span>
                        </span>
                      ) : isMember ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#00DC58]/15 border border-[#00DC58]/40 text-[#00DC58] text-[9px] sm:text-[10px] font-bold flex items-center gap-1">
                          <UserCheck size={10} className="flex-shrink-0" />
                          <span>Member</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-background border border-border text-text-secondary text-[9px] sm:text-[10px] font-medium">
                          Open Club
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Club Description */}
                  <p className="text-[11px] sm:text-xs text-text-secondary mt-3 line-clamp-2 leading-relaxed break-words">
                    {club.description || 'Dedicated local futsal and football club. Join to connect, play competitive fixtures, and coordinate lineups.'}
                  </p>

                  {/* Club Stats Counter */}
                  <div className="grid grid-cols-2 gap-2 mt-3.5 p-2 rounded-xl sm:rounded-2xl bg-background/60 border border-border/60 text-center w-full min-w-0">
                    <div 
                      onClick={() => {
                        triggerHaptic('light');
                        setSelectedClubForMembers(club);
                      }}
                      className="cursor-pointer hover:bg-surface-elevated/70 p-1.5 rounded-lg sm:rounded-xl transition-colors active:scale-95"
                      title="View registered members"
                    >
                      <span className="block text-base sm:text-lg font-black text-accent">{memberCount}</span>
                      <span className="text-[9px] sm:text-[10px] font-mono text-text-secondary uppercase tracking-wider flex items-center justify-center gap-1 truncate">
                        <Users size={9} className="flex-shrink-0" /> Members
                      </span>
                    </div>

                    <div className="p-1.5 rounded-lg sm:rounded-xl">
                      <span className="block text-base sm:text-lg font-black text-text-primary">{tournamentCount}</span>
                      <span className="text-[9px] sm:text-[10px] font-mono text-text-secondary uppercase tracking-wider flex items-center justify-center gap-1 truncate">
                        <Trophy size={9} className="flex-shrink-0" /> Tournaments
                      </span>
                    </div>
                  </div>

                  {/* Creator Info */}
                  <div className="mt-2.5 flex items-center justify-between text-[10px] sm:text-[11px] text-text-secondary gap-2 w-full min-w-0">
                    <span className="truncate flex-1 min-w-0">
                      Leader: <strong className="text-text-primary">{club.createdBy?.name || 'Club Captain'}</strong>
                    </span>
                    {isOwner && (
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={() => handleEdit(club)}
                          className="p-1.5 rounded-lg bg-background hover:bg-border text-text-secondary hover:text-accent transition-colors"
                          title="Edit Club Details"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to delete ${club.name}?`)) {
                              deleteClubMutation.mutate(club.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-background hover:bg-border text-text-secondary hover:text-danger transition-colors"
                          title="Delete Club"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Actions: Join / Club Chat */}
                <div className="mt-4 pt-3 border-t border-border/60 flex items-center gap-2 w-full min-w-0">
                  {isMember ? (
                    <>
                      <Button
                        variant="accent"
                        size="sm"
                        onClick={() => handleOpenClubChat(club.id)}
                        className="flex-1 font-bold text-xs h-9 sm:h-9 flex items-center justify-center gap-1.5 shadow-sm active:scale-95 rounded-xl min-w-0 truncate"
                      >
                        <MessageSquare size={13} className="flex-shrink-0" />
                        <span className="truncate">Live Group Chat</span>
                      </Button>

                      {!isOwner && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (confirm(`Are you sure you want to leave ${club.name}?`)) {
                              leaveClubMutation.mutate(club.id);
                            }
                          }}
                          disabled={leaveClubMutation.isPending}
                          className="px-2 text-[11px] text-text-secondary hover:text-danger hover:bg-danger/10 h-9 rounded-xl flex-shrink-0"
                          title="Leave Club"
                        >
                          Leave
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        triggerHaptic('medium');
                        joinClubMutation.mutate(club.id);
                      }}
                      disabled={joinClubMutation.isPending}
                      className="w-full font-bold text-xs h-9 sm:h-9 border-accent text-accent hover:bg-accent hover:text-background flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-sm rounded-xl min-w-0 truncate"
                    >
                      <UserCheck size={14} className="flex-shrink-0" />
                      <span className="truncate">Register & Join Live Chat</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. CREATE / EDIT CLUB MODAL */}
      {/* ========================================================================= */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editId ? "⚙️ Edit Club Details" : "🏆 Create a New Club"}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4 pt-1">
          {/* Logo Preset Picker */}
          <div>
            <label className="block text-xs font-bold text-text-secondary mb-1.5">Club Crest / Badge</label>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar overscroll-contain">
              {PRESET_CRESTS.map((emoji) => (
                <button
                  type="button"
                  key={emoji}
                  onClick={() => setFormData({ ...formData, logo: emoji })}
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl text-xl flex items-center justify-center border transition-all flex-shrink-0 ${
                    formData.logo === emoji
                      ? 'bg-accent/20 border-accent scale-105 shadow-sm'
                      : 'bg-background border-border hover:border-accent/40'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <Input 
            label="Club Name" 
            placeholder="e.g. Lahore Thunder FC, FC Synnovara"
            value={formData.name} 
            onChange={(e) => setFormData({...formData, name: e.target.value})} 
            required 
          />

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <Input 
              label="City" 
              placeholder="e.g. Lahore"
              value={formData.city} 
              onChange={(e) => setFormData({...formData, city: e.target.value})} 
              required
            />
            <Input 
              label="Country" 
              placeholder="e.g. Pakistan"
              value={formData.country} 
              onChange={(e) => setFormData({...formData, country: e.target.value})} 
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-text-secondary mb-1">Club Description & Play Style</label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              placeholder="Share your club's match schedule, turf preferences, or team goals..."
              className="w-full bg-background border border-border rounded-xl p-3 text-xs sm:text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
            />
          </div>

          {/* Group Chat Feature Notice */}
          <div className="p-3 rounded-xl sm:rounded-2xl bg-accent/10 border border-accent/30 text-xs text-accent space-y-1">
            <div className="flex items-center gap-1.5 font-bold">
              <Sparkles size={13} />
              <span>Automatic Live Group Chat</span>
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              When you create this club, an official <strong>Club Group Chat</strong> will be generated instantly. Every player who registers will be added automatically to coordinate matches!
            </p>
          </div>
          
          <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 justify-end pt-2">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)} className="w-full sm:w-auto h-10">
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={saveClubMutation.isPending} className="w-full sm:w-auto font-bold h-10">
              {editId ? 'Save Changes' : 'Create Club & Launch Chat'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* 4. CLUB MEMBERS ROSTER MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(selectedClubForMembers)}
        onClose={() => setSelectedClubForMembers(null)}
        title={`👥 ${selectedClubForMembers?.name || 'Club'} Roster`}
        size="md"
      >
        <div className="space-y-3 pt-1">
          <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-2 text-xs text-text-secondary border-b border-border/60 pb-2.5">
            <span className="truncate">{selectedClubForMembers?.city} • {selectedClubForMembers?.memberCount || clubMembers.length} Registered Members</span>
            <Button
              variant="accent"
              size="sm"
              onClick={() => {
                const cId = selectedClubForMembers?.id;
                setSelectedClubForMembers(null);
                if (cId) handleOpenClubChat(cId);
              }}
              className="h-8 px-3 text-xs font-bold flex items-center gap-1 self-stretch xs:self-auto justify-center"
            >
              <MessageSquare size={12} />
              <span>Open Group Chat</span>
            </Button>
          </div>

          {isLoadingMembers ? (
            <div className="text-center py-8 text-xs text-text-secondary">Loading roster...</div>
          ) : clubMembers.length === 0 ? (
            <div className="text-center py-8 text-xs text-text-secondary">No members found.</div>
          ) : (
            <div className="max-h-72 overflow-y-auto no-scrollbar divide-y divide-border/40 overscroll-contain">
              {clubMembers.map((member: any) => {
                const u = member.user;
                const isOwner = selectedClubForMembers?.createdById === u?.id;

                return (
                  <div key={member.id} className="py-2.5 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-surface-elevated border border-accent/40 flex items-center justify-center text-accent font-extrabold text-xs overflow-hidden flex-shrink-0">
                        {u?.photo ? (
                          <img src={u.photo} alt={u.name} className="w-full h-full object-cover" />
                        ) : (
                          <span>{u?.name?.substring(0, 2).toUpperCase() || 'SQ'}</span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-xs font-bold text-text-primary truncate">{u?.name || 'Player'}</h4>
                          {isOwner && (
                            <span className="px-1.5 py-0.2 rounded bg-accent/15 border border-accent/40 text-accent text-[9px] font-bold">
                              Owner
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-text-secondary truncate">
                          {u?.position || 'PIV'} • {u?.city || 'Lahore'}
                        </p>
                      </div>
                    </div>

                    {u?.id !== user?.id && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          setSelectedClubForMembers(null);
                          try {
                            const res: any = await chatApi.getOrCreateDirect(u.id);
                            const convoId = res.data?.conversation?.id;
                            if (convoId) navigate(`/inbox?conversationId=${convoId}`);
                          } catch (err) {
                            navigate('/inbox');
                          }
                        }}
                        className="h-7 px-2 text-[10px] font-bold border-border/80 text-text-secondary hover:text-text-primary flex-shrink-0"
                      >
                        DM 💬
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
