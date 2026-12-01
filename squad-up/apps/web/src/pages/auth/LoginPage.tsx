import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { triggerHaptic } from '../../lib/native';
import { 
  Shield, 
  User, 
  Mail, 
  Lock, 
  KeyRound, 
  ArrowRight, 
  Sparkles, 
  Zap, 
  Flame,
  CheckCircle2,
  ChevronLeft,
  Eye,
  EyeOff,
  Trophy,
  Award,
  Users,
  UserPlus
} from 'lucide-react';
import PullToRefresh from '../../components/common/PullToRefresh';

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const initialTab = searchParams.get('tab') === 'admin' ? 'admin' : 'player';

  const [tab, setTab] = useState<'player' | 'admin'>(initialTab);
  const [step, setStep] = useState<'login' | 'otp'>('login');
  
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [isNotRegistered, setIsNotRegistered] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const { login, verifyOtp, isLoading } = useAuthStore();
  const { addToast } = useUIStore();
  
  const location = useLocation();
  const navigate = useNavigate();
  const from = location.state?.from || '/';

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  // Demo 1-tap quick player login
  const handleQuickPlayerLogin = async () => {
    setError('');
    setIsNotRegistered(false);
    setSuccessMsg('');
    triggerHaptic('light');
    try {
      const res = await login('player@squadup.pk', 'player123');
      if (res.success && !res.requireOtp) {
        triggerHaptic('success');
        addToast({ type: 'success', title: 'Welcome back, Daniyal Ahmed!' });
        navigate(from, { replace: true });
      } else {
        setError(res.message || 'Quick demo login failed.');
      }
    } catch {
      setError('Login failed. Ensure backend server is running.');
    }
  };

  // Demo 1-tap quick admin login
  const handleQuickAdminLogin = async () => {
    setError('');
    setIsNotRegistered(false);
    setSuccessMsg('');
    triggerHaptic('light');
    try {
      const res = await login('fahadworks086@gmail.com', 'AhmedFahad@10.');
      if (res.success && !res.requireOtp) {
        triggerHaptic('success');
        addToast({ type: 'success', title: 'Welcome back, Super Admin!' });
        navigate(from, { replace: true });
      } else {
        setError(res.message || 'Quick admin login failed.');
      }
    } catch {
      setError('Login failed. Ensure backend server is running.');
    }
  };

  // Standard Player Login Form Submit
  const handlePlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsNotRegistered(false);
    setSuccessMsg('');
    triggerHaptic('light');

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your player email address');
      return;
    }

    if (!password) {
      setError('Please enter your account password');
      return;
    }

    try {
      const res = await login(cleanEmail, password);
      if (res.success) {
        if (res.requireOtp) {
          triggerHaptic('medium');
          setSuccessMsg(`Verification code sent to ${cleanEmail}`);
          setStep('otp');
        } else {
          triggerHaptic('success');
          addToast({ type: 'success', title: 'Welcome back!', description: 'Player profile loaded successfully.' });
          navigate(from, { replace: true });
        }
      } else {
        triggerHaptic('error');
        const errMsg = res.message || 'Invalid email or password.';
        setError(errMsg);
        if (errMsg.toLowerCase().includes('create') || errMsg.toLowerCase().includes('register') || errMsg.toLowerCase().includes('no account') || errMsg.toLowerCase().includes('not found')) {
          setIsNotRegistered(true);
        }
      }
    } catch (err: any) {
      triggerHaptic('error');
      const msg = err.response?.data?.message || 'Unable to connect to server. Please try again.';
      setError(msg);
      if (msg.toLowerCase().includes('create') || msg.toLowerCase().includes('register') || msg.toLowerCase().includes('not found')) {
        setIsNotRegistered(true);
      }
    }
  };

  // Admin Login Submit
  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsNotRegistered(false);
    setSuccessMsg('');
    triggerHaptic('light');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Email and master password are required for admin sign in');
      return;
    }

    try {
      const res = await login(cleanEmail, password);
      if (res.success) {
        if (res.requireOtp) {
          triggerHaptic('medium');
          setSuccessMsg(`Two-factor verification code dispatched to ${cleanEmail}`);
          setStep('otp');
        } else {
          triggerHaptic('success');
          addToast({ type: 'success', title: 'Admin identity authenticated!' });
          navigate(from, { replace: true });
        }
      } else {
        triggerHaptic('error');
        setError(res.message || 'Invalid administrator credentials.');
      }
    } catch (err: any) {
      triggerHaptic('error');
      setError(err.response?.data?.message || 'Admin authentication failed. Ensure server is active.');
    }
  };

  // Admin / Player OTP Submit
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    triggerHaptic('medium');

    if (!otp) {
      setError('6-Digit verification code is required');
      return;
    }

    try {
      const res = await verifyOtp(email.trim(), otp.trim(), password);
      if (res.success) {
        triggerHaptic('success');
        addToast({ type: 'success', title: 'Identity verified successfully!' });
        navigate(from, { replace: true });
      } else {
        triggerHaptic('error');
        setError(res.message || 'Invalid or expired verification code.');
      }
    } catch {
      triggerHaptic('error');
      setError('Verification code validation failed.');
    }
  };

  return (
    <PullToRefresh className="min-h-screen bg-background text-text-primary flex flex-col justify-between relative overflow-x-hidden pt-safe pb-safe">
      {/* Background Decorative Neon Pitch Atmosphere */}
      <div className="fixed inset-0 pointer-events-none opacity-20 overflow-hidden">
        <div className="absolute top-1/4 left-1/3 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-accent/10 rounded-full blur-[160px]" />
        <div className="absolute bottom-10 right-10 w-[500px] h-[500px] bg-danger/10 rounded-full blur-[140px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#30363D_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />
      </div>

      {/* Top Navbar */}
      <header className="relative z-10 w-full px-4 sm:px-8 py-4 flex items-center justify-between border-b border-border/40 bg-surface/80 backdrop-blur-md">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent group-hover:scale-105 transition-transform shadow-[0_0_15px_rgba(0,255,102,0.2)]">
            <Shield className="w-5 h-5 fill-accent/20" />
          </div>
          <div>
            <span className="font-extrabold text-lg tracking-tight text-text-primary">Squad<span className="text-accent">Up</span></span>
            <span className="block text-[10px] text-text-secondary uppercase tracking-widest font-mono">Tournament Platform</span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <Link 
            to="/signup"
            className="text-xs sm:text-sm font-semibold text-text-secondary hover:text-accent transition-colors flex items-center gap-1.5"
          >
            <span className="hidden sm:inline">New player?</span>
            <span className="text-accent underline underline-offset-4 font-bold">Register Profile</span>
          </Link>
        </div>
      </header>

      {/* Main Content Grid: Desktop Split View Showcase + Mobile Centered Login Form */}
      <main className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* ========================================================= */}
          {/* LEFT COLUMN: DESKTOP SHOWCASE (Visible on lg: screens)    */}
          {/* ========================================================= */}
          <div className="hidden lg:flex lg:col-span-7 flex-col justify-center space-y-8 pr-4">
            
            {/* Tagline & Pitch */}
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent/10 border border-accent/25 text-accent text-xs font-extrabold tracking-wide uppercase shadow-[0_0_15px_rgba(0,255,102,0.15)]">
                <Sparkles size={14} /> Official Futsal & Football Player Network
              </div>
              <h1 className="text-4xl xl:text-5xl font-black tracking-tight text-text-primary leading-[1.15]">
                Step Onto The Pitch. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-[#66FFAA] to-accent">
                  Dominate The Tournament.
                </span>
              </h1>
              <p className="text-sm text-text-secondary max-w-lg leading-relaxed">
                Log in to access your verified player passport, view live tournament brackets, track match statistics, and manage your team roster in real time.
              </p>
            </div>

            {/* Showcase Visual: FIFA FUT Style Player Passport Preview Card */}
            <div className="flex items-center gap-6">
              
              {/* FIFA Card Preview */}
              <div className="w-[240px] bg-gradient-to-b from-[#161B22] via-[#0D1117] to-[#161B22] border-2 border-accent/40 rounded-3xl p-4 shadow-[0_0_35px_rgba(0,255,102,0.25)] text-center relative overflow-hidden group hover:scale-[1.02] transition-all duration-300 flex-shrink-0 select-none">
                <div className="absolute inset-0 bg-[radial-gradient(#00FF66_1px,transparent_1px)] [background-size:12px_12px] opacity-20 pointer-events-none" />
                
                {/* Top Badge */}
                <div className="relative z-10 flex justify-between items-start border-b border-border/50 pb-2.5">
                  <div className="text-left">
                    <span className="text-3xl font-black text-accent tracking-tighter block leading-none drop-shadow-[0_2px_8px_rgba(0,255,102,0.5)]">89</span>
                    <span className="text-[11px] font-extrabold text-text-primary tracking-wider uppercase font-mono">PIVOT</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-xs font-bold text-accent block">#10</span>
                    <span className="text-[9px] text-text-secondary">Lahore</span>
                  </div>
                </div>

                {/* Avatar Initial Badge */}
                <div className="relative z-10 my-3 flex justify-center items-center">
                  <div className="w-16 h-16 rounded-2xl bg-surface/90 border-2 border-accent/40 flex items-center justify-center text-xl font-black text-accent shadow-inner">
                    DA
                  </div>
                </div>

                {/* Player Name */}
                <div className="relative z-10 border-b border-border/50 pb-2 bg-surface/80 backdrop-blur-md rounded-xl p-1.5 mb-2 border border-border/40">
                  <h3 className="text-sm font-black text-text-primary truncate uppercase tracking-tight">Daniyal Ahmed</h3>
                  <div className="flex items-center justify-center gap-1.5 text-[9px] text-text-secondary mt-0.5 font-medium">
                    <span>175 cm</span>
                    <span>•</span>
                    <span>Right Foot</span>
                  </div>
                </div>

                {/* Stats Matrix */}
                <div className="relative z-10 grid grid-cols-2 gap-x-2 gap-y-1 p-1.5 rounded-xl bg-surface/80 backdrop-blur-md border border-border/40 text-[11px] font-mono font-bold">
                  <div className="flex justify-between"><span className="text-text-secondary">PAC</span><span className="text-accent">91</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">DRI</span><span className="text-accent">88</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">SHO</span><span className="text-accent">86</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">DEF</span><span className="text-accent">62</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">PAS</span><span className="text-accent">84</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">PHY</span><span className="text-accent">78</span></div>
                </div>
              </div>

              {/* Feature Highlights Breakdown List */}
              <div className="space-y-3.5 flex-1">
                <div className="flex items-start gap-3 p-3 rounded-2xl bg-surface/70 border border-border/60 hover:border-accent/40 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/25 flex items-center justify-center text-accent shrink-0">
                    <Trophy size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">Live Tournament Center</h4>
                    <p className="text-[11px] text-text-secondary mt-0.5">Real-time match fixtures, knockout brackets, and automatic group standings.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-surface/70 border border-border/60 hover:border-accent/40 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/25 flex items-center justify-center text-accent shrink-0">
                    <Award size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">Verified Player Passport</h4>
                    <p className="text-[11px] text-text-secondary mt-0.5">Track individual goals, assists, MVP honors, and match player ratings.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-2xl bg-surface/70 border border-border/60 hover:border-accent/40 transition-colors">
                  <div className="w-9 h-9 rounded-xl bg-accent/10 border border-accent/25 flex items-center justify-center text-accent shrink-0">
                    <Users size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-text-primary">Seamless Squad Sync</h4>
                    <p className="text-[11px] text-text-secondary mt-0.5">Automatically link to your team roster upon signing in with your email.</p>
                  </div>
                </div>
              </div>

            </div>

            {/* Live Metrics Footnote */}
            <div className="pt-2 border-t border-border/40 flex items-center gap-6 text-xs text-text-secondary font-mono">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <span className="font-bold text-text-primary">50+</span> Tournaments
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-text-primary">1,200+</span> Futsal Players
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-text-primary">85+</span> Verified Squads
              </div>
            </div>

          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: LOGIN FORM (Mobile & Desktop Unified Card)  */}
          {/* ========================================================= */}
          <div className="w-full lg:col-span-5 max-w-md mx-auto">
            
            {/* Mobile Header (Hidden on Desktop) */}
            <div className="lg:hidden text-center mb-6 space-y-1">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#161B22] to-[#0D1117] border border-[#30363D] shadow-[0_0_30px_rgba(0,255,102,0.25)] flex items-center justify-center text-accent mx-auto mb-2 group hover:scale-105 transition-all">
                <Shield className="w-8 h-8 fill-accent/20" strokeWidth={2.2} />
              </div>
              <h1 className="text-2xl font-black tracking-tight text-text-primary">
                Squad<span className="text-accent">Up</span>
              </h1>
              <p className="text-xs text-text-secondary">
                Futsal & Football Tournament Platform
              </p>
            </div>

            {/* Login Card */}
            <Card className="p-6 sm:p-8 border-border bg-surface/90 backdrop-blur-xl shadow-2xl relative overflow-hidden">
              
              {/* Segmented Role Switcher */}
              {step === 'login' && (
                <div className="flex bg-background p-1 rounded-xl border border-border/80 mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setTab('player');
                      setError('');
                      setIsNotRegistered(false);
                    }}
                    className={`flex-1 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all duration-200 ${
                      tab === 'player'
                        ? 'bg-accent text-[#0D1117] shadow-sm'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <User size={15} /> Player Access
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setTab('admin');
                      setError('');
                      setIsNotRegistered(false);
                    }}
                    className={`flex-1 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition-all duration-200 ${
                      tab === 'admin'
                        ? 'bg-accent text-[#0D1117] shadow-sm'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    <Shield size={15} /> Organizer & Admin
                  </button>
                </div>
              )}

              {/* Error Message Box with Conditional "Create Account" CTA */}
              {error && (
                <div className="mb-4 p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs sm:text-sm font-medium space-y-2 animate-shake">
                  <div className="flex items-center gap-2">
                    <Flame size={16} className="flex-shrink-0 text-danger" />
                    <span className="leading-snug">{error}</span>
                  </div>
                  {isNotRegistered && (
                    <div className="pt-2 border-t border-danger/20 flex justify-end">
                      <Link
                        to="/signup"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-danger text-white hover:bg-danger/90 text-xs font-bold transition-all shadow-xs"
                      >
                        <UserPlus size={13} /> Create Player Account Now <ArrowRight size={13} />
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Success Message */}
              {successMsg && (
                <div className="mb-4 p-3 rounded-xl bg-accent/10 border border-accent/30 text-accent text-xs sm:text-sm font-medium flex items-center gap-2">
                  <CheckCircle2 size={16} className="flex-shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* ======================================= */}
              {/* TAB 1: PLAYER SIGN IN                   */}
              {/* ======================================= */}
              {tab === 'player' && step === 'login' && (
                <form onSubmit={handlePlayerSubmit} className="space-y-4 animate-fade-in">
                  <div>
                    <Input
                      label="Player Email"
                      type="email"
                      placeholder="e.g. player@squadup.pk"
                      leftIcon={<Mail size={16} />}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) {
                          setError('');
                          setIsNotRegistered(false);
                        }
                      }}
                      required
                      autoComplete="email"
                    />
                  </div>

                  <div>
                    <Input
                      label="Account Password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      leftIcon={<Lock size={16} />}
                      rightIcon={
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="text-text-secondary hover:text-text-primary transition-colors p-1"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) {
                          setError('');
                          setIsNotRegistered(false);
                        }
                      }}
                      required
                      autoComplete="current-password"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="accent"
                    className="w-full h-11 text-sm font-extrabold shadow-[0_0_15px_rgba(0,255,102,0.3)] mt-2"
                    isLoading={isLoading}
                  >
                    Sign In to Player Portal <ArrowRight size={16} className="ml-1" />
                  </Button>

                  {/* 1-Tap Quick Demo Access */}
                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border/60" /></div>
                    <div className="relative flex justify-center text-[10px] uppercase font-mono"><span className="bg-surface px-2 text-text-secondary">Or Quick Test</span></div>
                  </div>

                  <button
                    type="button"
                    onClick={handleQuickPlayerLogin}
                    disabled={isLoading}
                    className="w-full py-2.5 px-3 rounded-xl border border-border bg-background hover:bg-surface-elevated hover:border-accent/40 text-text-secondary hover:text-text-primary text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                  >
                    <Zap size={14} className="text-accent" /> 1-Tap Demo Player Sign In (Daniyal Ahmed)
                  </button>

                  {/* Link to Signup */}
                  <div className="pt-4 border-t border-border/40 text-center">
                    <p className="text-xs text-text-secondary">
                      Don't have a futsal player profile yet?
                    </p>
                    <Link
                      to="/signup"
                      className="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent/10 border border-accent/25 text-accent hover:bg-accent hover:text-[#0D1117] text-xs sm:text-sm font-extrabold transition-all duration-200 shadow-xs"
                    >
                      <Sparkles size={14} /> Create Futsal Player Passport <ArrowRight size={14} />
                    </Link>
                  </div>
                </form>
              )}

              {/* ======================================= */}
              {/* TAB 2: ORGANIZER & ADMIN SIGN IN        */}
              {/* ======================================= */}
              {tab === 'admin' && step === 'login' && (
                <form onSubmit={handleAdminSubmit} className="space-y-4 animate-fade-in">
                  <div>
                    <Input
                      label="Admin Email Address"
                      type="email"
                      placeholder="admin@squadup.pk"
                      leftIcon={<Mail size={16} />}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError('');
                      }}
                      required
                      autoComplete="email"
                    />
                  </div>

                  <div>
                    <Input
                      label="Admin Master Password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      leftIcon={<Lock size={16} />}
                      rightIcon={
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="text-text-secondary hover:text-text-primary transition-colors p-1"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError('');
                      }}
                      required
                      autoComplete="current-password"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-background border border-border text-[11px] text-text-secondary flex items-start gap-2">
                    <Shield size={14} className="text-accent shrink-0 mt-0.5" />
                    <span>Enter your administrator master credentials to sign in directly with full super-admin access privileges.</span>
                  </div>

                  <Button
                    type="submit"
                    variant="accent"
                    className="w-full h-11 text-sm font-extrabold shadow-[0_0_15px_rgba(0,255,102,0.3)] mt-2"
                    isLoading={isLoading}
                  >
                    Sign In as Administrator <ArrowRight size={16} className="ml-1" />
                  </Button>

                  {/* 1-Tap Quick Demo Admin Access */}
                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border/60" /></div>
                    <div className="relative flex justify-center text-[10px] uppercase font-mono"><span className="bg-surface px-2 text-text-secondary">Or Quick Test</span></div>
                  </div>

                  <button
                    type="button"
                    onClick={handleQuickAdminLogin}
                    disabled={isLoading}
                    className="w-full py-2.5 px-3 rounded-xl border border-border bg-background hover:bg-surface-elevated hover:border-accent/40 text-text-secondary hover:text-text-primary text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                  >
                    <Zap size={14} className="text-accent" /> 1-Tap Admin Sign In (Super Admin)
                  </button>
                </form>
              )}

              {/* ======================================= */}
              {/* STEP: OTP 2FA VERIFICATION              */}
              {/* ======================================= */}
              {step === 'otp' && (
                <form onSubmit={handleOtpSubmit} className="space-y-4 animate-scale-in">
                  <div className="text-center space-y-1 mb-2">
                    <div className="w-12 h-12 rounded-full bg-accent/15 border border-accent/30 text-accent flex items-center justify-center mx-auto mb-2">
                      <KeyRound size={22} />
                    </div>
                    <h3 className="font-bold text-base text-text-primary">Two-Factor Authentication</h3>
                    <p className="text-xs text-text-secondary">Enter the 6-digit code dispatched to <strong className="text-text-primary">{email}</strong></p>
                  </div>

                  <Input
                    label="6-Digit Verification Code"
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    className="text-center text-lg tracking-widest font-mono font-bold"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    required
                    autoFocus
                  />

                  <Button
                    type="submit"
                    variant="accent"
                    className="w-full h-11 text-sm font-extrabold shadow-[0_0_15px_rgba(0,255,102,0.3)]"
                    isLoading={isLoading}
                  >
                    Confirm & Access Portal <ArrowRight size={16} className="ml-1" />
                  </Button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('login');
                      setOtp('');
                      setError('');
                    }}
                    className="w-full text-xs text-text-secondary hover:text-text-primary flex items-center justify-center gap-1 pt-2"
                  >
                    <ChevronLeft size={14} /> Back to credentials
                  </button>
                </form>
              )}

            </Card>

          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center py-4 text-xs text-text-secondary font-mono border-t border-border/30 bg-surface/40">
        SquadUp • Enterprise Tournament Management &amp; Player Passport System
      </footer>
    </PullToRefresh>
  );
}
