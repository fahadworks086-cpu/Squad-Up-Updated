import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { authApi, playersApi, quickMatchesApi } from '../../services/api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { triggerHaptic } from '../../lib/native';
import { fileToBase64 } from '../../lib/utils';
import { downloadCardImage, shareCardImage, shareToWhatsAppDirect } from '../../lib/cardExport';
import { 
  User, 
  Shield, 
  Trophy, 
  MapPin, 
  Phone, 
  Mail, 
  Calendar, 
  Edit3, 
  CheckCircle2, 
  Sparkles, 
  Zap, 
  Flame, 
  Activity, 
  Target, 
  LogOut,
  Award,
  Sliders,
  Instagram,
  Facebook,
  ChevronRight,
  Camera,
  Trash2,
  Loader2,
  UploadCloud,
  Download,
  Share2,
  MessageCircle
} from 'lucide-react';

const FUTSAL_POSITIONS: Record<string, { name: string; badge: string; desc: string }> = {
  GK: { name: 'Goalkeeper (GK)', badge: '🧤 GK', desc: 'Shot stopping & fly-keeper distribution' },
  FIXO: { name: 'Fixo (Defender)', badge: '🛡️ FIX', desc: 'Tactical anchor & interceptions' },
  ALA_L: { name: 'Ala Left (Left Wing)', badge: '⚡ ALA-L', desc: 'Pace & 1v1 flank cutting' },
  ALA_R: { name: 'Ala Right (Right Wing)', badge: '⚡ ALA-R', desc: 'Transitions & crosses' },
  PIVOT: { name: 'Pivot (Striker)', badge: '🎯 PIV', desc: 'Hold-up play & clinical finishes' },
  UNIVERSAL: { name: 'Universal', badge: '🔄 UNI', desc: 'Versatile all-around athlete' },
};

export default function ProfilePage() {
  const { user, setUser, logout } = useAuthStore();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  // Edit Form State
  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: (user as any)?.phone || '',
    city: (user as any)?.city || 'Lahore',
    position: (user as any)?.position || 'PIVOT',
    preferredFoot: (user as any)?.preferredFoot || 'RIGHT',
    height: (user as any)?.height || 175,
    weight: (user as any)?.weight || 70,
    jerseyNumber: (user as any)?.jerseyNumber || 10,
    bio: (user as any)?.bio || '',
    instagram: (user as any)?.instagram || '',
    facebook: (user as any)?.facebook || '',
  });
  const [modalPhoto, setModalPhoto] = useState<string>(user?.photo || '');

  // Query Player Stats if user has an id
  const { data: statsResponse, isLoading: isLoadingStats } = useQuery({
    queryKey: ['myPlayerStats', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      try {
        const res = await playersApi.getStats(user.id);
        return res.data;
      } catch {
        return null;
      }
    },
    enabled: !!user?.id,
  });

  const stats = statsResponse || {
    goals: 0,
    assists: 0,
    yellowCards: 0,
    redCards: 0,
    potms: 0,
    avgRating: 8.5,
    matchesPlayed: 0,
  };

  // Query Quick Match Stats for Profile
  const { data: quickStats } = useQuery({
    queryKey: ['myQuickMatchStats', user?.id],
    queryFn: async () => {
      try {
        const res = await quickMatchesApi.getStats();
        return res.data;
      } catch {
        return null;
      }
    },
    enabled: !!user?.id,
  });

  const { data: recentQuickMatches } = useQuery({
    queryKey: ['myRecentQuickMatches', user?.id],
    queryFn: async () => {
      try {
        const res = await quickMatchesApi.getAll(1, 4);
        return res.data || [];
      } catch {
        return [];
      }
    },
    enabled: !!user?.id,
  });

  const handleOpenEditModal = () => {
    triggerHaptic('light');
    setFormData({
      name: user?.name || '',
      phone: (user as any)?.phone || '',
      city: (user as any)?.city || 'Lahore',
      position: (user as any)?.position || 'PIVOT',
      preferredFoot: (user as any)?.preferredFoot || 'RIGHT',
      height: (user as any)?.height || 175,
      weight: (user as any)?.weight || 70,
      jerseyNumber: (user as any)?.jerseyNumber || 10,
      bio: (user as any)?.bio || '',
      instagram: (user as any)?.instagram || '',
      facebook: (user as any)?.facebook || '',
    });
    setModalPhoto(user?.photo || '');
    setIsEditModalOpen(true);
  };

  // Download Card as PNG Image
  const handleDownloadCard = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    triggerHaptic('light');

    try {
      await downloadCardImage(cardRef.current, user?.name || 'Player');
      triggerHaptic('success');
      addToast({
        type: 'success',
        title: 'Player Card Downloaded!',
        description: 'Saved high-res PNG image to your device gallery.',
      });
    } catch (err) {
      triggerHaptic('error');
      addToast({ type: 'error', title: 'Failed to download player card' });
    } finally {
      setIsExporting(false);
    }
  };

  // Share Card via Native Share Sheet (WhatsApp, Instagram, etc.)
  const handleShareCard = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    triggerHaptic('light');

    try {
      const res = await shareCardImage(cardRef.current, user?.name || 'Player');
      if (res.success) {
        triggerHaptic('success');
        addToast({
          type: 'success',
          title: 'Player Card Ready!',
          description: 'Share it to WhatsApp, Instagram, or your team group.',
        });
      }
    } catch (err) {
      triggerHaptic('error');
      addToast({ type: 'error', title: 'Failed to share card' });
    } finally {
      setIsExporting(false);
    }
  };

  // Direct 1-Tap WhatsApp Share
  const handleWhatsAppShare = async () => {
    if (!cardRef.current) return;
    setIsExporting(true);
    triggerHaptic('medium');

    try {
      await shareToWhatsAppDirect(cardRef.current, user?.name || 'Player');
      triggerHaptic('success');
      addToast({
        type: 'success',
        title: 'Opening WhatsApp...',
        description: 'Sharing your official verified passport.',
      });
    } catch (err) {
      triggerHaptic('error');
      addToast({ type: 'error', title: 'Failed to open WhatsApp' });
    } finally {
      setIsExporting(false);
    }
  };

  // Photo change inside Edit Modal
  const handleModalPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await fileToBase64(file);
      setModalPhoto(base64);
      triggerHaptic('light');
      addToast({ type: 'success', title: 'Card photo selected! Save to apply.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Could not process selected image' });
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    triggerHaptic('medium');

    try {
      const payload: any = {
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        photo: modalPhoto,
        city: formData.city,
        position: formData.position,
        preferredFoot: formData.preferredFoot,
        height: Number(formData.height),
        weight: Number(formData.weight),
        jerseyNumber: Number(formData.jerseyNumber),
        bio: formData.bio.trim(),
        instagram: formData.instagram.trim(),
        facebook: formData.facebook.trim(),
      };

      const res: any = await authApi.updateProfile(payload);
      const updatedUser = res.data || res;
      setUser(updatedUser);

      triggerHaptic('success');
      addToast({ type: 'success', title: 'Profile updated successfully!' });
      setIsEditModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['myPlayerStats'] });
    } catch (err: any) {
      triggerHaptic('error');
      addToast({
        type: 'error',
        title: err.response?.data?.message || 'Failed to update profile',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const posInfo = FUTSAL_POSITIONS[(user as any)?.position || 'PIVOT'] || FUTSAL_POSITIONS['PIVOT'];
  const userRole = user?.role ? user.role.replace('_', ' ') : 'PLAYER';
  const isSuperAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  return (
    <div className="space-y-6 sm:space-y-8 max-w-5xl mx-auto pb-12 animate-fade-in">
      
      {/* Top Banner & Action Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-text-primary">
              Futsal Player Passport
            </h1>
            <Badge variant="accent" className="font-mono text-xs">
              <Sparkles size={11} className="mr-1" /> Verified
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Manage your official futsal ID, player ratings, physical metrics & team roster status.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant="accent"
            size="sm"
            onClick={handleOpenEditModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 font-bold shadow-sm"
          >
            <Edit3 size={15} /> Edit Profile
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              triggerHaptic('medium');
              logout();
            }}
            className="text-danger hover:bg-danger/10 flex items-center gap-1.5"
          >
            <LogOut size={15} /> Logout
          </Button>
        </div>
      </div>

      {/* Main Profile Grid: Left FIFA Card / Right Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        
        {/* Left: FIFA Style Verified Player Card (4 Cols) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div 
            ref={cardRef}
            className="w-full max-w-[320px] bg-gradient-to-b from-[#161B22] via-[#0D1117] to-[#161B22] border-2 border-accent/40 rounded-3xl p-5 sm:p-6 shadow-[0_0_40px_rgba(0,255,102,0.18)] text-center relative overflow-hidden group hover-lift select-none"
          >
            {/* Player Photo as Full Card Background */}
            {user?.photo ? (
              <>
                <img
                  src={user.photo}
                  alt={user.name || 'Player Background'}
                  className="absolute inset-0 w-full h-full object-cover object-top filter contrast-105 transition-transform duration-500 group-hover:scale-105"
                />
                {/* Premium Dark Gradient Vignette for Text Legibility */}
                <div className="absolute inset-0 bg-gradient-to-b from-[#0D1117]/85 via-[#0D1117]/35 to-[#0D1117]/95" />
                <div className="absolute inset-0 bg-[radial-gradient(#00FF66_1px,transparent_1px)] [background-size:14px_14px] opacity-10 pointer-events-none" />
              </>
            ) : (
              /* Ambient Background Grid when no photo */
              <div className="absolute inset-0 bg-[radial-gradient(#00FF66_1px,transparent_1px)] [background-size:14px_14px] opacity-15" />
            )}
            
            {/* Card Header Info */}
            <div className="relative z-10 flex justify-between items-start border-b border-border/50 pb-3">
              <div className="text-left">
                <span className="text-4xl font-black text-accent tracking-tighter block leading-none drop-shadow-[0_2px_10px_rgba(0,255,102,0.4)]">
                  {stats.avgRating ? Math.round(Number(stats.avgRating) * 10) : 88}
                </span>
                <span className="text-xs font-extrabold text-text-primary tracking-wider uppercase font-mono mt-1 block">
                  {(user as any)?.position || 'PIV'}
                </span>
              </div>
              <div className="text-right font-mono">
                <span className="text-sm font-bold text-accent block">#{(user as any)?.jerseyNumber || 10}</span>
                <span className="text-[10px] text-text-secondary">{(user as any)?.city || 'Lahore'}</span>
              </div>
            </div>

            {/* Center Area */}
            <div className="relative z-10 my-6 sm:my-8 flex flex-col items-center justify-center min-h-[100px]">
              {!user?.photo && (
                /* Initial Fallback Box when no photo uploaded */
                <div className="w-24 h-24 rounded-3xl bg-surface/80 border-2 border-accent/40 flex items-center justify-center text-3xl font-black text-accent shadow-[0_0_25px_rgba(0,255,102,0.22)] backdrop-blur-sm">
                  <span>{user?.name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
                </div>
              )}
            </div>

            {/* Player Name & Role */}
            <div className="relative z-10 border-b border-border/50 pb-3 bg-surface/70 backdrop-blur-md rounded-2xl p-2.5 mb-3 border border-border/40 shadow-xs">
              <h3 className="text-lg sm:text-xl font-black text-text-primary truncate uppercase tracking-tight">
                {user?.name || 'Daniyal Ahmed'}
              </h3>
              <p className="text-xs font-semibold text-accent mt-0.5">{posInfo.badge}</p>
              <div className="flex items-center justify-center gap-2 text-[11px] text-text-secondary mt-1 font-medium">
                <span>{(user as any)?.height || 175} cm</span>
                <span>•</span>
                <span>{(user as any)?.preferredFoot || 'Right'} Foot</span>
              </div>
            </div>

            {/* Card Skill Breakdown */}
            <div className="relative z-10 grid grid-cols-2 gap-x-4 gap-y-1.5 p-2.5 rounded-2xl bg-surface/70 backdrop-blur-md border border-border/40 text-xs font-mono font-bold shadow-xs">
              <div className="flex justify-between"><span className="text-text-secondary">PAC</span><span className="text-accent">84</span></div>
              <div className="flex justify-between"><span className="text-text-secondary">DRI</span><span className="text-accent">86</span></div>
              <div className="flex justify-between"><span className="text-text-secondary">SHO</span><span className="text-accent">82</span></div>
              <div className="flex justify-between"><span className="text-text-secondary">DEF</span><span className="text-accent">68</span></div>
              <div className="flex justify-between"><span className="text-text-secondary">PAS</span><span className="text-accent">80</span></div>
              <div className="flex justify-between"><span className="text-text-secondary">PHY</span><span className="text-accent">76</span></div>
            </div>
          </div>

          <div className="mt-3 text-center">
            <span className="text-[11px] text-text-secondary font-mono">
              SquadUp Passport ID: <strong className="text-text-primary font-mono">{user?.id?.substring(0, 8) || 'SQ-9841'}</strong>
            </span>
          </div>

          {/* Quick Action Buttons: Share & Download Card */}
          <div className="mt-4 w-full max-w-[320px] space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadCard}
                disabled={isExporting}
                className="flex items-center justify-center gap-1.5 font-bold text-xs bg-surface border-border hover:border-accent/40 hover:text-accent shadow-xs py-2.5"
              >
                {isExporting ? <Loader2 size={14} className="animate-spin text-accent" /> : <Download size={14} className="text-accent" />}
                <span>Save Card</span>
              </Button>

              <Button
                variant="accent"
                size="sm"
                onClick={handleShareCard}
                disabled={isExporting}
                className="flex items-center justify-center gap-1.5 font-bold text-xs shadow-xs py-2.5"
              >
                {isExporting ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
                <span>Share Card</span>
              </Button>
            </div>

            <button
              type="button"
              onClick={handleWhatsAppShare}
              disabled={isExporting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-[#25D366]/40 text-[#25D366] text-xs font-bold transition-all shadow-xs active:scale-98"
            >
              <MessageCircle size={16} />
              <span>Share on WhatsApp</span>
            </button>
          </div>
        </div>

        {/* Right: Performance Stats & Detailed Profile (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Quick Stats Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="p-3.5 sm:p-4 border-border bg-surface text-center">
              <span className="text-xs text-text-secondary font-medium block">Goals</span>
              <span className="text-2xl sm:text-3xl font-black text-accent mt-1 block">
                {stats.goals || 0}
              </span>
            </Card>

            <Card className="p-3.5 sm:p-4 border-border bg-surface text-center">
              <span className="text-xs text-text-secondary font-medium block">Assists</span>
              <span className="text-2xl sm:text-3xl font-black text-accent mt-1 block">
                {stats.assists || 0}
              </span>
            </Card>

            <Card className="p-3.5 sm:p-4 border-border bg-surface text-center">
              <span className="text-xs text-text-secondary font-medium block">POTM Awards</span>
              <span className="text-2xl sm:text-3xl font-black text-[#00FF66] mt-1 block">
                {stats.potms || 0}
              </span>
            </Card>

            <Card className="p-3.5 sm:p-4 border-border bg-surface text-center">
              <span className="text-xs text-text-secondary font-medium block">Cards (Y / R)</span>
              <span className="text-xl sm:text-2xl font-black text-text-primary mt-1 block">
                <span className="text-warning">{stats.yellowCards || 0}</span> / <span className="text-danger">{stats.redCards || 0}</span>
              </span>
            </Card>
          </div>

          {/* Detailed Futsal Attributes Card */}
          <Card className="p-5 sm:p-6 border-border bg-surface space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-bold text-base text-text-primary flex items-center gap-2">
                <Target size={18} className="text-accent" /> Futsal Athletic Attributes
              </h3>
              <button 
                onClick={handleOpenEditModal}
                className="text-xs text-accent hover:underline flex items-center gap-1 font-semibold"
              >
                <Edit3 size={13} /> Edit
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="bg-background/80 p-3 rounded-xl border border-border/70 space-y-1">
                <span className="text-text-secondary text-[11px] block">Primary Position</span>
                <span className="font-bold text-text-primary">{posInfo.name}</span>
                <p className="text-[11px] text-text-secondary">{posInfo.desc}</p>
              </div>

              <div className="bg-background/80 p-3 rounded-xl border border-border/70 space-y-1">
                <span className="text-text-secondary text-[11px] block">Preferred Foot</span>
                <span className="font-bold text-text-primary">{(user as any)?.preferredFoot || 'Right Foot'}</span>
                <p className="text-[11px] text-text-secondary">Precision ball manipulation</p>
              </div>

              <div className="bg-background/80 p-3 rounded-xl border border-border/70 space-y-1">
                <span className="text-text-secondary text-[11px] block">Height & Weight</span>
                <span className="font-bold text-text-primary">
                  {(user as any)?.height || 175} cm • {(user as any)?.weight || 70} kg
                </span>
                <p className="text-[11px] text-text-secondary">Balanced center of gravity</p>
              </div>

              <div className="bg-background/80 p-3 rounded-xl border border-border/70 space-y-1">
                <span className="text-text-secondary text-[11px] block">Squad Jersey Number</span>
                <span className="font-bold text-accent">#{(user as any)?.jerseyNumber || 10}</span>
                <p className="text-[11px] text-text-secondary">Roster registration priority</p>
              </div>
            </div>

            {/* Bio Section */}
            <div className="pt-2 border-t border-border/60">
              <span className="text-xs text-text-secondary block mb-1 font-medium">Player Bio & Notes</span>
              <p className="text-xs sm:text-sm text-text-primary bg-background/60 p-3 rounded-xl border border-border/50 italic">
                {(user as any)?.bio || 'Passionate futsal player competing in local regional leagues.'}
              </p>
            </div>
          </Card>

          {/* Account Details & Contact Card */}
          <Card className="p-5 sm:p-6 border-border bg-surface space-y-4">
            <h3 className="font-bold text-base text-text-primary border-b border-border pb-3 flex items-center gap-2">
              <User size={18} className="text-accent" /> Account & Contact Information
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-accent shrink-0">
                  <Mail size={16} />
                </div>
                <div className="overflow-hidden">
                  <span className="text-text-secondary text-[11px] block">Email Address</span>
                  <span className="font-semibold text-text-primary truncate block">{user?.email}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-accent shrink-0">
                  <Phone size={16} />
                </div>
                <div>
                  <span className="text-text-secondary text-[11px] block">Phone / WhatsApp</span>
                  <span className="font-semibold text-text-primary">{(user as any)?.phone || 'Not provided'}</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-accent shrink-0">
                  <MapPin size={16} />
                </div>
                <div>
                  <span className="text-text-secondary text-[11px] block">City / Chapter</span>
                  <span className="font-semibold text-text-primary">{(user as any)?.city || 'Lahore'}, Pakistan</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-elevated border border-border flex items-center justify-center text-accent shrink-0">
                  <Shield size={16} />
                </div>
                <div>
                  <span className="text-text-secondary text-[11px] block">System Role</span>
                  <span className="font-semibold text-accent capitalize">{userRole}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Quick Matches Independent Career Section */}
          <Card className="p-5 sm:p-6 border-border bg-gradient-to-br from-surface via-surface to-surface-elevated space-y-4 relative overflow-hidden shadow-lg">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-bold text-base text-text-primary flex items-center gap-2">
                  <Zap size={18} className="text-accent fill-accent/20" /> Quick Match Career Records
                </h3>
                <p className="text-[11px] text-text-secondary">
                  Personal friendly & training matches tracked exclusively for your profile.
                </p>
              </div>
              <Link
                to="/quick-match"
                className="text-xs text-accent hover:underline flex items-center gap-1 font-bold bg-accent/10 px-2.5 py-1.5 rounded-lg border border-accent/20 transition-all hover:bg-accent/20"
              >
                <span>Arena</span>
                <ChevronRight size={13} />
              </Link>
            </div>

            {/* Quick Match Performance Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-background/80 p-3 rounded-xl border border-border/70 text-center">
                <span className="text-text-secondary text-[11px] block">Quick Matches</span>
                <span className="text-xl sm:text-2xl font-black text-text-primary mt-0.5 block">
                  {quickStats?.totalMatches || 0}
                </span>
                <span className="text-[10px] text-text-secondary">
                  {quickStats?.wins || 0}W - {quickStats?.draws || 0}D - {quickStats?.losses || 0}L
                </span>
              </div>

              <div className="bg-background/80 p-3 rounded-xl border border-border/70 text-center">
                <span className="text-text-secondary text-[11px] block">Win Rate</span>
                <span className="text-xl sm:text-2xl font-black text-accent mt-0.5 block">
                  {quickStats?.winPercentage || 0}%
                </span>
                <span className="text-[10px] text-text-secondary">Career friendly rate</span>
              </div>

              <div className="bg-background/80 p-3 rounded-xl border border-border/70 text-center">
                <span className="text-text-secondary text-[11px] block">Goals & Assists</span>
                <span className="text-xl sm:text-2xl font-black text-[#00FF66] mt-0.5 block">
                  {quickStats?.goals || 0} <span className="text-xs text-text-secondary font-normal">G</span> / {quickStats?.assists || 0} <span className="text-xs text-text-secondary font-normal">A</span>
                </span>
                <span className="text-[10px] text-text-secondary">Direct involvements</span>
              </div>

              <div className="bg-background/80 p-3 rounded-xl border border-border/70 text-center">
                <span className="text-text-secondary text-[11px] block">Free Kicks / Pens</span>
                <span className="text-xl sm:text-2xl font-black text-text-primary mt-0.5 block">
                  {quickStats?.freeKicks || 0} / {quickStats?.penalties || 0}
                </span>
                <span className="text-[10px] text-text-secondary">Set piece tallies</span>
              </div>
            </div>

            {/* Recent Quick Match Logs */}
            {recentQuickMatches && recentQuickMatches.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-border/50">
                <span className="text-xs font-semibold text-text-secondary block">Recent Quick Matches</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {recentQuickMatches.slice(0, 4).map((m: any) => {
                    const userWon = m.teamAScore > m.teamBScore;
                    const isDraw = m.teamAScore === m.teamBScore;
                    return (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-lg bg-background/60 border border-border/60 flex items-center justify-between text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-bold text-text-primary truncate">
                            {m.teamAName} <span className="text-accent font-mono">{m.teamAScore}</span> - <span className="text-danger font-mono">{m.teamBScore}</span> {m.teamBName}
                          </p>
                          <span className="text-[10px] text-text-secondary">
                            {new Date(m.playedAt || m.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })} • {m.playersAside}v{m.playersAside}
                          </span>
                        </div>
                        <Badge
                          variant={userWon ? 'accent' : isDraw ? 'default' : 'danger'}
                          className="text-[9px] font-bold px-1.5 py-0.5 flex-shrink-0"
                        >
                          {userWon ? 'W' : isDraw ? 'D' : 'L'}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </Card>

        </div>
      </div>

      {/* Edit Profile Modal */}
      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit Futsal Profile" size="lg">
        <form onSubmit={handleSaveProfile} className="space-y-4 pt-2">
          
          {/* Photo Upload & Preview Row */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#0D1117] border border-border flex items-center gap-4">
            <div className="relative w-16 h-16 rounded-2xl bg-surface border-2 border-accent/40 flex items-center justify-center text-accent text-xl font-black shrink-0 overflow-hidden shadow-sm">
              {modalPhoto ? (
                <img src={modalPhoto} alt="Player Preview" className="w-full h-full object-cover rounded-2xl" />
              ) : (
                <span>{formData.name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <span className="text-xs font-bold text-text-primary block">Player Card Background Photo</span>
              <span className="text-[11px] text-text-secondary block mt-0.5">
                Upload your picture to display as the background of your verified Player Card
              </span>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-background text-xs font-extrabold hover:bg-accent/90 transition-colors shadow-xs">
                  <Camera size={13} /> {modalPhoto ? 'Change Card Photo' : 'Upload Card Photo'}
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleModalPhotoChange} 
                    className="hidden" 
                  />
                </label>
                {modalPhoto && (
                  <button
                    type="button"
                    onClick={() => setModalPhoto('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-danger hover:bg-danger/10 transition-colors"
                  >
                    <Trash2 size={13} /> Remove Photo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name *"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <Input
              label="Phone Number"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="0300 1234567"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-text-secondary">Primary Position</label>
              <select
                value={formData.position}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                className="w-full h-10 rounded-lg bg-surface border border-border px-3 text-sm text-text-primary hover:border-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/30"
              >
                <option value="GK">🧤 Goalkeeper (GK)</option>
                <option value="FIXO">🛡️ Fixo (Defender)</option>
                <option value="ALA_L">⚡ Ala Left (Left Wing)</option>
                <option value="ALA_R">⚡ Ala Right (Right Wing)</option>
                <option value="PIVOT">🎯 Pivot (Striker)</option>
                <option value="UNIVERSAL">🔄 Universal</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-text-secondary">Preferred Foot</label>
              <select
                value={formData.preferredFoot}
                onChange={(e) => setFormData({ ...formData, preferredFoot: e.target.value })}
                className="w-full h-10 rounded-lg bg-surface border border-border px-3 text-sm text-text-primary hover:border-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/30"
              >
                <option value="RIGHT">Right Foot</option>
                <option value="LEFT">Left Foot</option>
                <option value="BOTH">Both Feet (Ambidextrous)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Height (cm)"
              type="number"
              value={formData.height}
              onChange={(e) => setFormData({ ...formData, height: Number(e.target.value) })}
            />
            <Input
              label="Weight (kg)"
              type="number"
              value={formData.weight}
              onChange={(e) => setFormData({ ...formData, weight: Number(e.target.value) })}
            />
            <Input
              label="Jersey #"
              type="number"
              value={formData.jerseyNumber}
              onChange={(e) => setFormData({ ...formData, jerseyNumber: Number(e.target.value) })}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-secondary">City / Region</label>
            <select
              value={formData.city}
              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              className="w-full h-10 rounded-lg bg-surface border border-border px-3 text-sm text-text-primary hover:border-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/30"
            >
              <option value="Lahore">Lahore</option>
              <option value="Karachi">Karachi</option>
              <option value="Islamabad">Islamabad</option>
              <option value="Rawalpindi">Rawalpindi</option>
              <option value="Faisalabad">Faisalabad</option>
              <option value="Multan">Multan</option>
              <option value="Peshawar">Peshawar</option>
              <option value="Sialkot">Sialkot</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-text-secondary">Bio & Playstyle</label>
            <textarea
              rows={3}
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
              placeholder="Tell other captains & organizers about your strengths..."
              className="w-full rounded-xl bg-background border border-border p-3 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" isLoading={isSaving}>
              Save Profile Changes
            </Button>
          </div>
        </form>
      </Modal>

    </div>
  );
}
