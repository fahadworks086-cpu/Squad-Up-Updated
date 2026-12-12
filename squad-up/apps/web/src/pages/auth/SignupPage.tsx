import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { triggerHaptic } from '../../lib/native';
import { fileToBase64 } from '../../lib/utils';
import { authApi } from '../../services/api';
import { 
  Shield, 
  User, 
  Mail, 
  Lock, 
  Phone, 
  MapPin, 
  Calendar, 
  Sparkles, 
  CheckCircle2, 
  ChevronRight, 
  ChevronLeft,
  Flame,
  Award,
  Zap,
  Target,
  ArrowRight,
  Camera,
  Trash2
} from 'lucide-react';
import PullToRefresh from '../../components/common/PullToRefresh';

const FUTSAL_POSITIONS = [
  {
    id: 'GK',
    name: 'Goalkeeper (GK)',
    role: 'Portero / Shot Stopper',
    desc: 'Reflex saves, box dominance & fly-keeper distribution',
    badge: '🧤 GK',
  },
  {
    id: 'FIXO',
    name: 'Fixo (Defender)',
    role: 'Defensive Anchor',
    desc: 'Tactical organization, interceptions & pinpoint distribution',
    badge: '🛡️ FIX',
  },
  {
    id: 'ALA_L',
    name: 'Ala Left (Left Wing)',
    role: 'Flank Creator',
    desc: 'Explosive pace on left flank, 1v1 duels & cutting inside',
    badge: '⚡ ALA-L',
  },
  {
    id: 'ALA_R',
    name: 'Ala Right (Right Wing)',
    role: 'Flank Dynamo',
    desc: 'High-speed transitions, precision crosses & shooting',
    badge: '⚡ ALA-R',
  },
  {
    id: 'PIVOT',
    name: 'Pivot (Target Striker)',
    role: 'Target Man / Finisher',
    desc: 'Back-to-goal hold-up, lightning turns & clinical finishing',
    badge: '🎯 PIV',
  },
  {
    id: 'UNIVERSAL',
    name: 'Universal',
    role: 'All-Rounder',
    desc: 'Adaptable across all pitch positions and systems',
    badge: '🔄 UNI',
  },
];

const PREFERRED_FEET = [
  { id: 'RIGHT', label: 'Right Foot', icon: '👟', desc: 'Dominant right' },
  { id: 'LEFT', label: 'Left Foot', icon: '👟', desc: 'Magic left peg' },
  { id: 'BOTH', label: 'Both Feet', icon: '⚡', desc: 'Ambidextrous' },
];

const EXPERIENCE_LEVELS = [
  { id: 'BEGINNER', label: 'Casual / Weekend Warrior', desc: 'Friendly weekly kickabouts' },
  { id: 'INTERMEDIATE', label: 'Club / Amateur League', desc: 'Plays organized 5v5 tournaments' },
  { id: 'ADVANCED', label: 'Semi-Pro / Academy', desc: 'Competitive regional futsal circuit' },
  { id: 'PRO', label: 'Elite / Professional', desc: 'National / Premier futsal athlete' },
];

export default function SignupPage() {
  const navigate = useNavigate();
  const { register, isLoading } = useAuthStore();
  const { addToast } = useUIStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [error, setError] = useState('');
  const [checkingEmail, setCheckingEmail] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    photo: '',
    city: 'Lahore',
    dateOfBirth: '2000-01-01',
    preferredFoot: 'RIGHT',
    position: 'PIVOT',
    height: 175,
    weight: 70,
    jerseyNumber: 10,
    bio: '',
    experience: 'INTERMEDIATE',
    // Skills (50-99)
    pace: 82,
    shooting: 80,
    passing: 78,
    dribbling: 84,
    defending: 65,
    physical: 75,
  });

  const calculateOVR = () => {
    const { pace, shooting, passing, dribbling, defending, physical, position } = formData;
    if (position === 'GK') {
      return Math.round((defending * 0.4) + (physical * 0.3) + (passing * 0.2) + (pace * 0.1));
    }
    if (position === 'FIXO') {
      return Math.round((defending * 0.35) + (physical * 0.25) + (passing * 0.2) + (pace * 0.1) + (shooting * 0.1));
    }
    if (position === 'ALA_L' || position === 'ALA_R') {
      return Math.round((pace * 0.3) + (dribbling * 0.25) + (passing * 0.2) + (shooting * 0.15) + (physical * 0.1));
    }
    if (position === 'PIVOT') {
      return Math.round((shooting * 0.35) + (physical * 0.25) + (dribbling * 0.15) + (pace * 0.15) + (passing * 0.1));
    }
    return Math.round((pace + shooting + passing + dribbling + defending + physical) / 6);
  };

  const handleNextStep = async () => {
    setError('');
    triggerHaptic('light');

    if (step === 1) {
      if (!formData.name.trim()) {
        setError('Please enter your full name');
        return;
      }
      if (!formData.email.trim() || !formData.email.includes('@')) {
        setError('Please enter a valid email address');
        return;
      }
      if (!formData.password || formData.password.length < 8) {
        setError('Password must be at least 8 characters');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
        return;
      }
      // Ask the server now, so a taken email is reported here and not at the last step.
      // If the check itself fails (offline, too many tries), carry on: sign-up still checks again.
      setCheckingEmail(true);
      try {
        const res: any = await authApi.checkEmail(formData.email.trim().toLowerCase());
        if (res?.available === false) {
          triggerHaptic('error');
          setError('An account with this email already exists. Try logging in instead.');
          return;
        }
      } catch {
        // continue
      } finally {
        setCheckingEmail(false);
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    }
  };

  const handlePrevStep = () => {
    setError('');
    triggerHaptic('light');
    if (step > 1) {
      setStep((prev) => (prev - 1) as any);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const base64 = await fileToBase64(file);
      setFormData(prev => ({ ...prev, photo: base64 }));
      triggerHaptic('light');
      addToast({ type: 'success', title: 'Profile photo selected!' });
    } catch (err) {
      addToast({ type: 'error', title: 'Could not process photo' });
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    triggerHaptic('medium');

    try {
      const payload: any = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        phone: formData.phone.trim(),
        photo: formData.photo || null,
        city: formData.city,
        dateOfBirth: formData.dateOfBirth,
        preferredFoot: formData.preferredFoot,
        position: formData.position,
        height: Number(formData.height),
        weight: Number(formData.weight),
        jerseyNumber: Number(formData.jerseyNumber),
        bio: formData.bio || `${formData.experience} futsal player with passion for the game.`,
      };

      const res = await register(payload);
      if (res.success) {
        triggerHaptic('success');
        addToast({
          type: 'success',
          title: 'Welcome to SquadUp!',
          description: `Player profile created for ${formData.name}.`,
        });
        navigate('/', { replace: true });
      } else {
        triggerHaptic('error');
        setError(res.message || 'Registration failed. Please try again.');
      }
    } catch (err: any) {
      triggerHaptic('error');
      setError(err.message || 'An unexpected error occurred during signup.');
    }
  };

  const overallRating = calculateOVR();

  return (
    <PullToRefresh className="min-h-screen bg-background text-text-primary flex flex-col justify-between relative overflow-x-hidden pt-safe pb-safe">
      {/* Background Decorative Pitch Atmosphere */}
      <div className="fixed inset-0 pointer-events-none opacity-20 overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-accent/10 rounded-full blur-[140px]" />
        <div className="absolute bottom-10 -right-20 w-[400px] h-[400px] bg-danger/10 rounded-full blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#30363D_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />
      </div>

      {/* Top Bar Header */}
      <header className="relative z-10 w-full px-4 sm:px-8 py-4 flex items-center justify-between border-b border-border/40 bg-surface/80 backdrop-blur-md">
        <Link to="/login" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-[0_0_15px_rgba(0,255,102,0.2)]">
            <Shield className="w-5 h-5 fill-accent/20" />
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight text-text-primary">Squad<span className="text-accent">Up</span></span>
            <span className="block text-[10px] text-text-secondary uppercase tracking-widest font-mono">Futsal ID</span>
          </div>
        </Link>

        <Link 
          to="/login"
          className="text-xs sm:text-sm font-semibold text-text-secondary hover:text-accent transition-colors flex items-center gap-1.5"
        >
          <span>Already registered?</span>
          <span className="text-accent underline underline-offset-4">Log in</span>
        </Link>
      </header>

      {/* Main Registration Container */}
      <main className="relative z-10 max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10 flex-1 flex flex-col justify-center">
        {/* Title & Progress Bar */}
        <div className="text-center mb-6 sm:mb-8 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/10 border border-accent/25 text-accent text-xs font-semibold">
            <Sparkles size={13} /> Official Futsal Player Card
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-text-primary">
            Create Your <span className="text-accent">Player Profile</span>
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary max-w-md mx-auto">
            Build your verified futsal passport, join local tournaments, track live goals & get scouted.
          </p>
        </div>

        {/* Step Progression Stepper */}
        <div className="mb-6 sm:mb-8 max-w-xl mx-auto w-full">
          <div className="flex items-center justify-between relative px-2">
            <div className="absolute top-1/2 left-4 right-4 h-0.5 bg-border -translate-y-1/2 -z-10" />
            <div 
              className="absolute top-1/2 left-4 h-0.5 bg-accent -translate-y-1/2 -z-10 transition-all duration-300 shadow-[0_0_8px_#00FF66]"
              style={{ width: `${((step - 1) / 3) * 100}%` }}
            />
            {[
              { num: 1, label: 'Account' },
              { num: 2, label: 'Profile' },
              { num: 3, label: 'Skills' },
              { num: 4, label: 'Card' },
            ].map((s) => {
              const isCompleted = step > s.num;
              const isActive = step === s.num;
              return (
                <div key={s.num} className="flex flex-col items-center gap-1.5">
                  <div 
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm transition-all duration-300 ${
                      isActive 
                        ? 'bg-accent text-[#0D1117] ring-4 ring-accent/20 shadow-[0_0_15px_rgba(0,255,102,0.4)] scale-110' 
                        : isCompleted
                          ? 'bg-accent text-[#0D1117]'
                          : 'bg-surface border border-border text-text-secondary'
                    }`}
                  >
                    {isCompleted ? <CheckCircle2 size={16} /> : s.num}
                  </div>
                  <span className={`text-[10px] sm:text-xs font-semibold ${isActive ? 'text-accent' : 'text-text-secondary'}`}>
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="max-w-xl mx-auto w-full mb-6 p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs sm:text-sm font-medium flex items-center gap-2 animate-shake">
            <Flame size={16} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Wizard Card Body */}
        <Card className="p-5 sm:p-8 border-border bg-surface/90 backdrop-blur-xl shadow-2xl relative">
          
          {/* STEP 1: Basic Credentials */}
          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div className="border-b border-border/60 pb-3">
                <h2 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
                  <User size={20} className="text-accent" /> Personal & Account Information
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">Let's start with your contact details.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name *"
                  placeholder="e.g. Daniyal Ahmed"
                  leftIcon={<User size={16} />}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
                <Input
                  label="Email Address *"
                  type="email"
                  placeholder="e.g. player@squadup.pk"
                  leftIcon={<Mail size={16} />}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Password *"
                  type="password"
                  placeholder="At least 6 characters"
                  leftIcon={<Lock size={16} />}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                />
                <Input
                  label="Confirm Password *"
                  type="password"
                  placeholder="Repeat your password"
                  leftIcon={<Lock size={16} />}
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                />
              </div>

              {/* Profile Photo Picker */}
              <div className="p-3.5 rounded-2xl bg-[#0D1117] border border-border flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-2xl bg-surface border-2 border-accent/40 flex items-center justify-center text-accent text-xl font-black shrink-0 overflow-hidden shadow-sm">
                  {formData.photo ? (
                    <img src={formData.photo} alt="Player Preview" className="w-full h-full object-cover rounded-2xl" />
                  ) : (
                    <span>{formData.name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <span className="text-xs font-bold text-text-primary block">Player Passport Photo (Optional)</span>
                  <span className="text-[11px] text-text-secondary block mt-0.5">
                    Upload your picture to appear on your verified FIFA card
                  </span>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-background text-xs font-extrabold hover:bg-accent/90 transition-colors shadow-xs">
                      <Camera size={13} /> {formData.photo ? 'Change Photo' : 'Upload Photo'}
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handlePhotoUpload} 
                        className="hidden" 
                      />
                    </label>
                    {formData.photo && (
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, photo: '' }))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-danger hover:bg-danger/10 transition-colors"
                      >
                        <Trash2 size={13} /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Phone / WhatsApp Number"
                  placeholder="e.g. 0300 1234567"
                  leftIcon={<Phone size={16} />}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-text-secondary flex items-center gap-1.5">
                    <MapPin size={14} className="text-accent" /> City / Region *
                  </label>
                  <select
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full h-10 rounded-lg bg-surface border border-border px-3 text-sm text-text-primary hover:border-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent/50 transition-all"
                  >
                    <option value="Lahore">Lahore</option>
                    <option value="Karachi">Karachi</option>
                    <option value="Islamabad">Islamabad</option>
                    <option value="Rawalpindi">Rawalpindi</option>
                    <option value="Faisalabad">Faisalabad</option>
                    <option value="Multan">Multan</option>
                    <option value="Peshawar">Peshawar</option>
                    <option value="Sialkot">Sialkot</option>
                    <option value="Gujranwala">Gujranwala</option>
                    <option value="Quetta">Quetta</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-border/40">
                <Button variant="accent" onClick={handleNextStep} isLoading={checkingEmail} className="w-full sm:w-auto px-6">
                  Next: Futsal Profile <ChevronRight size={18} className="ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: Futsal Profile & Physical Attributes */}
          {step === 2 && (
            <div className="space-y-6 animate-fade-in">
              <div className="border-b border-border/60 pb-3">
                <h2 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
                  <Target size={20} className="text-accent" /> Position & Physical Stats
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">Select your primary on-pitch futsal role and body attributes.</p>
              </div>

              {/* Futsal Position Selection */}
              <div className="space-y-2.5">
                <label className="block text-sm font-bold text-text-primary">
                  Primary Futsal Position *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {FUTSAL_POSITIONS.map((pos) => {
                    const isSelected = formData.position === pos.id;
                    return (
                      <div
                        key={pos.id}
                        onClick={() => {
                          triggerHaptic('light');
                          setFormData({ ...formData, position: pos.id });
                        }}
                        className={`p-3.5 rounded-xl border cursor-pointer transition-all duration-200 relative overflow-hidden ${
                          isSelected
                            ? 'bg-accent/10 border-accent text-text-primary shadow-[0_0_15px_rgba(0,255,102,0.15)] ring-1 ring-accent'
                            : 'bg-background/80 border-border hover:border-text-secondary/40 text-text-secondary'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${isSelected ? 'bg-accent text-[#0D1117]' : 'bg-surface text-text-secondary border border-border'}`}>
                            {pos.badge}
                          </span>
                          {isSelected && <CheckCircle2 size={16} className="text-accent" />}
                        </div>
                        <h4 className="text-sm font-bold text-text-primary">{pos.name}</h4>
                        <p className="text-[11px] text-text-secondary mt-1 line-clamp-2">{pos.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Preferred Foot */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-text-primary">
                  Preferred Foot *
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {PREFERRED_FEET.map((foot) => {
                    const isSelected = formData.preferredFoot === foot.id;
                    return (
                      <button
                        type="button"
                        key={foot.id}
                        onClick={() => {
                          triggerHaptic('light');
                          setFormData({ ...formData, preferredFoot: foot.id });
                        }}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          isSelected
                            ? 'bg-accent/15 border-accent text-accent font-bold shadow-sm ring-1 ring-accent'
                            : 'bg-background border-border text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        <span className="text-xl block mb-1">{foot.icon}</span>
                        <span className="text-xs sm:text-sm font-bold block">{foot.label}</span>
                        <span className="text-[10px] text-text-secondary hidden sm:block mt-0.5">{foot.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Physical Parameters */}
              <div className="space-y-3.5 pt-2">
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
                  <Input
                    label="Height (cm)"
                    type="number"
                    min={120}
                    max={230}
                    value={formData.height}
                    onChange={(e) => setFormData({ ...formData, height: Number(e.target.value) })}
                  />
                  <Input
                    label="Weight (kg)"
                    type="number"
                    min={40}
                    max={150}
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: Number(e.target.value) })}
                  />
                  <Input
                    label="Jersey #"
                    type="number"
                    min={1}
                    max={99}
                    value={formData.jerseyNumber}
                    onChange={(e) => setFormData({ ...formData, jerseyNumber: Number(e.target.value) })}
                  />
                </div>

                <div className="max-w-[220px]">
                  <Input
                    label="Date of Birth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex justify-between pt-4 border-t border-border/40">
                <Button variant="ghost" onClick={handlePrevStep} className="flex items-center gap-1">
                  <ChevronLeft size={18} /> Back
                </Button>
                <Button variant="accent" onClick={handleNextStep} className="px-6">
                  Next: Skill Ratings <ChevronRight size={18} className="ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: Skill Self-Assessment & Experience */}
          {step === 3 && (
            <div className="space-y-6 animate-fade-in">
              <div className="border-b border-border/60 pb-3 flex justify-between items-start">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-text-primary flex items-center gap-2">
                    <Zap size={20} className="text-accent" /> Skill Assessment & Attributes
                  </h2>
                  <p className="text-xs text-text-secondary mt-0.5">Rate your technical futsal abilities (50 - 99 scale).</p>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-text-secondary uppercase font-mono block">Estimated OVR</span>
                  <span className="text-2xl font-black text-accent">{overallRating}</span>
                </div>
              </div>

              {/* 6 Core Futsal Radar Attributes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'pace', label: '⚡ PAC (Pace & Sprint Speed)', val: formData.pace, color: 'accent' },
                  { key: 'shooting', label: '🎯 SHO (Shooting & Accuracy)', val: formData.shooting, color: 'accent' },
                  { key: 'passing', label: '⚽ PAS (Passing & Vision)', val: formData.passing, color: 'accent' },
                  { key: 'dribbling', label: '🪄 DRI (Dribbling & 1v1 Agility)', val: formData.dribbling, color: 'accent' },
                  { key: 'defending', label: '🛡️ DEF (Defending & Tackling)', val: formData.defending, color: 'accent' },
                  { key: 'physical', label: '💪 PHY (Physicality & Stamina)', val: formData.physical, color: 'accent' },
                ].map((stat) => (
                  <div key={stat.key} className="bg-background/80 p-3.5 rounded-xl border border-border space-y-2">
                    <div className="flex justify-between items-center text-xs font-bold">
                      <span className="text-text-primary">{stat.label}</span>
                      <span className="font-mono text-sm px-2 py-0.5 rounded bg-surface border border-border text-accent">
                        {stat.val}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={99}
                      value={stat.val}
                      onChange={(e) => setFormData({ ...formData, [stat.key]: Number(e.target.value) })}
                      className="w-full accent-[#00FF66] bg-surface h-1.5 rounded-lg cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              {/* Experience Level */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-text-primary">
                  Experience Tier
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EXPERIENCE_LEVELS.map((exp) => {
                    const isSelected = formData.experience === exp.id;
                    return (
                      <div
                        key={exp.id}
                        onClick={() => {
                          triggerHaptic('light');
                          setFormData({ ...formData, experience: exp.id });
                        }}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-accent/10 border-accent text-text-primary ring-1 ring-accent'
                            : 'bg-background border-border text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs sm:text-sm font-bold text-text-primary">{exp.label}</h4>
                          {isSelected && <CheckCircle2 size={14} className="text-accent" />}
                        </div>
                        <p className="text-[11px] text-text-secondary mt-0.5">{exp.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bio */}
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-text-secondary">
                  Player Bio & Style Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  placeholder="e.g. Quick-footed ala who thrives on counter-attacks and dead-ball situations."
                  className="w-full rounded-xl bg-background border border-border p-3 text-xs sm:text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent/50"
                />
              </div>

              <div className="flex justify-between pt-4 border-t border-border/40">
                <Button variant="ghost" onClick={handlePrevStep} className="flex items-center gap-1">
                  <ChevronLeft size={18} /> Back
                </Button>
                <Button variant="accent" onClick={handleNextStep} className="px-6">
                  Preview Player Card <ChevronRight size={18} className="ml-1" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: Live FUT Futsal Card Review & Submission */}
          {step === 4 && (
            <div className="space-y-6 animate-fade-in">
              <div className="border-b border-border/60 pb-3 text-center sm:text-left">
                <h2 className="text-lg sm:text-xl font-bold text-text-primary flex items-center justify-center sm:justify-start gap-2">
                  <Award size={20} className="text-accent" /> Review Your Verified Futsal Card
                </h2>
                <p className="text-xs text-text-secondary mt-0.5">Everything looks sharp! Confirm to enter the SquadUp database.</p>
              </div>

              {/* Interactive Player Card & Details Breakdown */}
              <div className="flex flex-col md:flex-row gap-6 items-center">
                
                {/* FIFA Style Futsal Card */}
                <div className="w-full max-w-[280px] bg-gradient-to-b from-[#161B22] via-[#0D1117] to-[#161B22] border-2 border-accent/40 rounded-3xl p-5 shadow-[0_0_35px_rgba(0,255,102,0.2)] text-center relative overflow-hidden group hover-lift flex-shrink-0 select-none">
                  {/* Photo as Background */}
                  {formData.photo ? (
                    <>
                      <img
                        src={formData.photo}
                        alt={formData.name || 'Player Background'}
                        className="absolute inset-0 w-full h-full object-cover object-top filter contrast-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-b from-[#0D1117]/85 via-[#0D1117]/35 to-[#0D1117]/95" />
                      <div className="absolute inset-0 bg-[radial-gradient(#00FF66_1px,transparent_1px)] [background-size:12px_12px] opacity-10 pointer-events-none" />
                    </>
                  ) : (
                    /* Subtle Card Background Pattern */
                    <div className="absolute inset-0 bg-[radial-gradient(#00FF66_1px,transparent_1px)] [background-size:12px_12px] opacity-15" />
                  )}
                  
                  {/* Top Stats Banner */}
                  <div className="relative z-10 flex justify-between items-start border-b border-border/50 pb-3">
                    <div className="text-left">
                      <span className="text-4xl font-black text-accent tracking-tighter block leading-none drop-shadow-[0_2px_10px_rgba(0,255,102,0.4)]">{overallRating}</span>
                      <span className="text-xs font-extrabold text-text-primary tracking-wider uppercase font-mono">{formData.position}</span>
                    </div>
                    <div className="text-right font-mono">
                      <span className="text-xs font-bold text-accent block">#{formData.jerseyNumber}</span>
                      <span className="text-[10px] text-text-secondary">{formData.city}</span>
                    </div>
                  </div>

                  {/* Center Showcase / Initial Fallback */}
                  <div className="relative z-10 my-4 flex justify-center min-h-[72px] items-center">
                    {!formData.photo && (
                      <div className="w-18 h-18 rounded-2xl bg-surface/80 border-2 border-accent/30 flex items-center justify-center text-2xl font-black text-accent shadow-inner backdrop-blur-sm">
                        {formData.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}
                      </div>
                    )}
                  </div>

                  {/* Player Name */}
                  <div className="relative z-10 border-b border-border/50 pb-2.5 bg-surface/70 backdrop-blur-md rounded-2xl p-2 mb-2.5 border border-border/40 shadow-xs">
                    <h3 className="text-base sm:text-lg font-black text-text-primary truncate uppercase tracking-tight">{formData.name || 'Your Name'}</h3>
                    <div className="flex items-center justify-center gap-2 text-[10px] text-text-secondary mt-0.5 font-medium">
                      <span>{formData.height} cm</span>
                      <span>•</span>
                      <span>{formData.preferredFoot} Foot</span>
                    </div>
                  </div>

                  {/* 6 Stats Grid */}
                  <div className="relative z-10 grid grid-cols-2 gap-x-3 gap-y-1 p-2 rounded-2xl bg-surface/70 backdrop-blur-md border border-border/40 text-xs font-mono font-bold shadow-xs">
                    <div className="flex justify-between"><span className="text-text-secondary">PAC</span><span className="text-accent">{formData.pace}</span></div>
                    <div className="flex justify-between"><span className="text-text-secondary">DRI</span><span className="text-accent">{formData.dribbling}</span></div>
                    <div className="flex justify-between"><span className="text-text-secondary">SHO</span><span className="text-accent">{formData.shooting}</span></div>
                    <div className="flex justify-between"><span className="text-text-secondary">DEF</span><span className="text-accent">{formData.defending}</span></div>
                    <div className="flex justify-between"><span className="text-text-secondary">PAS</span><span className="text-accent">{formData.passing}</span></div>
                    <div className="flex justify-between"><span className="text-text-secondary">PHY</span><span className="text-accent">{formData.physical}</span></div>
                  </div>
                </div>

                {/* Details Summary Table */}
                <div className="flex-1 w-full space-y-3 bg-background/60 p-4 sm:p-5 rounded-2xl border border-border">
                  <h4 className="text-sm font-bold text-text-primary border-b border-border/60 pb-2">Profile Summary</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-text-secondary block">Email</span>
                      <span className="font-semibold text-text-primary truncate block">{formData.email}</span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">City</span>
                      <span className="font-semibold text-text-primary">{formData.city}, Pakistan</span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">Role</span>
                      <span className="font-semibold text-accent">{FUTSAL_POSITIONS.find(p => p.id === formData.position)?.name}</span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">Preferred Foot</span>
                      <span className="font-semibold text-text-primary">{formData.preferredFoot}</span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">Experience</span>
                      <span className="font-semibold text-text-primary">{formData.experience}</span>
                    </div>
                    <div>
                      <span className="text-text-secondary block">Contact Phone</span>
                      <span className="font-semibold text-text-primary">{formData.phone || 'None'}</span>
                    </div>
                  </div>

                  {formData.bio && (
                    <div className="pt-2 border-t border-border/40 text-xs">
                      <span className="text-text-secondary block">Bio</span>
                      <p className="text-text-primary italic mt-0.5">{formData.bio}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Actions */}
              <div className="flex flex-col sm:flex-row justify-between gap-3 pt-4 border-t border-border/40">
                <Button variant="ghost" onClick={handlePrevStep} className="order-2 sm:order-1 flex items-center justify-center gap-1">
                  <ChevronLeft size={18} /> Modify Info
                </Button>
                <Button 
                  variant="accent" 
                  onClick={() => handleSubmit()} 
                  isLoading={isLoading} 
                  className="order-1 sm:order-2 px-8 py-3 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,102,0.35)]"
                >
                  Create Futsal Account <ArrowRight size={18} />
                </Button>
              </div>
            </div>
          )}

        </Card>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center py-4 text-xs text-text-secondary font-mono">
        SquadUp Sports Management • Verified Player Passport v2.0
      </footer>
    </PullToRefresh>
  );
}
