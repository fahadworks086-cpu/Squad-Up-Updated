import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tournamentsApi, teamsApi } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { 
  Trophy, 
  Calendar, 
  MapPin, 
  Users, 
  DollarSign, 
  Plus, 
  Trash2, 
  CheckCircle, 
  Upload, 
  Clock, 
  Shield, 
  CreditCard, 
  Sparkles,
  ArrowRight,
  Info
} from 'lucide-react';
import { TournamentStatus } from '@squadup/types';
import PullToRefresh from '../../components/common/PullToRefresh';

export default function TournamentRegistrationPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();
  
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentOption, setPaymentOption] = useState<'later' | 'receipt'>('later');

  // Form State
  const [teamDetails, setTeamDetails] = useState({ name: '', city: user?.city || 'Lahore', jersey: '' });
  const [players, setPlayers] = useState<{ name: string; position: string; email?: string }[]>([
    { name: '', position: 'PIVOT' },
    { name: '', position: 'ALA' },
    { name: '', position: 'ALA' },
    { name: '', position: 'FIXO' },
    { name: '', position: 'GOALKEEPER' },
  ]);
  const [receiptBase64, setReceiptBase64] = useState<string>('');

  // Fetch tournament details
  const { data: tournamentRes, isLoading: isLoadingTournament } = useQuery({
    queryKey: ['tournament', id],
    queryFn: () => tournamentsApi.getById(id!),
    enabled: !!id,
  });

  const tournament = tournamentRes?.data;
  
  const minRequiredSquad = tournament?.minTeams || 5;

  const handleNextStep = () => {
    if (step === 1) {
      if (!teamDetails.name.trim()) {
        return addToast({ type: 'error', title: 'Team name is required' });
      }
      setStep(2);
    } else if (step === 2) {
      const validPlayers = players.filter(p => p.name.trim() !== '');
      // Captain + valid player rows >= minimum requirement
      if (validPlayers.length + 1 < minRequiredSquad) {
        return addToast({ 
          type: 'error', 
          title: `You need at least ${minRequiredSquad} players (including yourself as captain)` 
        });
      }
      setStep(3);
    }
  };

  const handleAddPlayer = () => {
    if (players.length >= 12) {
      return addToast({ type: 'error', title: 'Maximum 12 players allowed per squad' });
    }
    setPlayers([...players, { name: '', position: 'UNIVERSAL' }]);
  };

  const handleRemovePlayer = (index: number) => {
    const newPlayers = [...players];
    newPlayers.splice(index, 1);
    setPlayers(newPlayers);
  };

  const handlePlayerChange = (index: number, field: 'name' | 'position' | 'email', value: string) => {
    const newPlayers = [...players];
    newPlayers[index][field] = value;
    setPlayers(newPlayers);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptBase64(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      const validPlayers = players.filter(p => p.name.trim() !== '');
      
      // 1. Create Team with players
      const createTeamPayload = {
        name: teamDetails.name.trim(),
        city: teamDetails.city.trim(),
        jersey: teamDetails.jersey.trim() || undefined,
        communityId: tournament.communityId || undefined,
        players: validPlayers,
      };

      const teamRes: any = await teamsApi.create(createTeamPayload);
      const teamId = teamRes.data?.id || teamRes.id;

      // 2. Register Team for Tournament (Pay Later or with receipt)
      const receiptToSend = paymentOption === 'receipt' && receiptBase64 ? receiptBase64 : undefined;
      await tournamentsApi.registerTeam(tournament.id, teamId, receiptToSend);

      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });

      addToast({ type: 'success', title: 'Registration submitted successfully!' });
      setStep(4); // Success step
    } catch (error: any) {
      addToast({ 
        type: 'error', 
        title: error.response?.data?.message || 'Registration submission failed. Please try again.' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingTournament) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-text-secondary">Loading registration details...</div>;
  }

  if (!tournament) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-danger">Tournament not found.</div>;
  }

  const startDateObj = new Date(tournament.startDate);
  const cutoffDate = tournament.registrationDeadline 
    ? new Date(tournament.registrationDeadline) 
    : new Date(startDateObj.getTime() - 2 * 24 * 60 * 60 * 1000);

  const isRegistrationOpen = tournament.status === 'REGISTRATION_OPEN' || tournament.status === 'PUBLISHED';
  const isFull = (tournament.registeredTeams || 0) >= tournament.maxTeams;

  return (
    <PullToRefresh className="min-h-screen bg-background text-text-primary py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/25 text-accent text-xs font-bold uppercase">
            <Sparkles size={14} /> Official Tournament Entry
          </div>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Register Your Squad</h1>
          <p className="text-text-secondary text-sm md:text-base max-w-xl mx-auto">
            Enroll your team in <span className="text-accent font-bold">{tournament.name}</span>. Pay now or settle your fee before the 2-day cutoff.
          </p>
        </div>

        {/* Status Banners */}
        {!isRegistrationOpen && (
          <div className="bg-danger/10 text-danger p-4 rounded-xl text-center font-bold text-sm">
            Registration is currently closed for this tournament.
          </div>
        )}
        {isFull && (
          <div className="bg-danger/10 text-danger p-4 rounded-xl text-center font-bold text-sm">
            This tournament has reached its maximum capacity of {tournament.maxTeams} teams.
          </div>
        )}

        {(isRegistrationOpen && !isFull) && (
          <div className="flex flex-col md:flex-row gap-8">
            
            {/* Left Column: Tournament Details */}
            <div className="w-full md:w-1/3 space-y-6">
              <Card className="p-5 sm:p-6 border-border bg-surface shadow-sm h-full flex flex-col justify-between">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold border-b border-border/50 pb-2 flex items-center gap-2">
                    <Trophy size={18} className="text-accent" /> Tournament Summary
                  </h3>

                  <div className="space-y-3 text-xs sm:text-sm">
                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                      <span className="text-text-secondary">Format</span>
                      <strong className="text-text-primary font-bold">{tournament.format}</strong>
                    </div>

                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                      <span className="text-text-secondary">Entry Fee</span>
                      <strong className="text-accent font-black">
                        {tournament.entryFee > 0 ? `PKR ${tournament.entryFee.toLocaleString()}` : 'Free Entry'}
                      </strong>
                    </div>

                    {tournament.prizePool > 0 && (
                      <div className="flex justify-between items-center py-1 border-b border-border/30">
                        <span className="text-text-secondary">Prize Pool</span>
                        <strong className="text-success font-bold">PKR {tournament.prizePool.toLocaleString()}</strong>
                      </div>
                    )}

                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                      <span className="text-text-secondary">Kickoff Date</span>
                      <strong className="text-text-primary">{startDateObj.toLocaleDateString()}</strong>
                    </div>

                    <div className="flex justify-between items-center py-1 border-b border-border/30">
                      <span className="text-text-secondary">Registered</span>
                      <strong className="text-text-primary">{tournament.registeredTeams || 0} / {tournament.maxTeams} Teams</strong>
                    </div>

                    {tournament.venue && (
                      <div className="py-1">
                        <span className="text-text-secondary block text-xs">Venue:</span>
                        <span className="text-text-primary font-medium">{tournament.venue}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2-Day Cutoff Policy Card */}
                <div className="p-3 rounded-xl bg-background border border-accent/30 text-[11px] text-text-secondary space-y-1.5 mt-4">
                  <div className="flex items-center gap-1.5 text-accent font-bold">
                    <Clock size={14} /> Pay-Later Deadline
                  </div>
                  <p>
                    Registrations & fee payments must be settled at least 2 days prior to kickoff by <strong className="text-text-primary">{cutoffDate.toLocaleDateString()}</strong>.
                  </p>
                </div>
              </Card>
            </div>

            {/* Right Column: Registration Wizard */}
            <div className="w-full md:w-2/3">
              <Card className="p-6 md:p-8 border-border bg-surface shadow-lg relative overflow-hidden">
                
                {/* Step Indicators */}
                {step < 4 && (
                  <div className="flex items-center justify-between mb-8 relative">
                    <div className="absolute top-1/2 left-0 right-0 h-1 bg-border -z-10 -translate-y-1/2 rounded-full"></div>
                    {[
                      { num: 1, label: 'Team Info' },
                      { num: 2, label: 'Squad Roster' },
                      { num: 3, label: 'Payment Terms' }
                    ].map(s => (
                      <div key={s.num} className="flex flex-col items-center">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${step >= s.num ? 'bg-accent text-[#0D1117] shadow-[0_0_15px_rgba(0,255,102,0.4)]' : 'bg-background text-text-secondary border border-border'} transition-all duration-300`}>
                          {s.num}
                        </div>
                        <span className="text-[10px] text-text-secondary mt-1 font-semibold">{s.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Step 1: Team Basics */}
                {step === 1 && (
                  <div className="space-y-6 animate-fade-in">
                    <div>
                      <h2 className="text-xl font-bold">1. Team Profile</h2>
                      <p className="text-xs text-text-secondary mt-0.5">Enter your club or team name and region.</p>
                    </div>
                    
                    <div className="space-y-4">
                      <Input 
                        label="Team Name" 
                        placeholder="e.g. Lahore Thunder FC" 
                        value={teamDetails.name} 
                        onChange={e => setTeamDetails({...teamDetails, name: e.target.value})} 
                        required 
                      />
                      <Input 
                        label="City / Region" 
                        placeholder="e.g. Lahore, Karachi, Islamabad" 
                        value={teamDetails.city} 
                        onChange={e => setTeamDetails({...teamDetails, city: e.target.value})} 
                      />
                      <Input 
                        label="Jersey Kit Colors (Optional)" 
                        placeholder="e.g. Black / Neon Green" 
                        value={teamDetails.jersey} 
                        onChange={e => setTeamDetails({...teamDetails, jersey: e.target.value})} 
                      />
                    </div>

                    <div className="flex justify-end pt-4 border-t border-border/40">
                      <Button variant="accent" onClick={handleNextStep} className="font-bold">
                        Next: Squad Roster <ArrowRight size={14} className="ml-1" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 2: Roster / Players */}
                {step === 2 && (
                  <div className="space-y-6 animate-fade-in">
                    <div className="flex justify-between items-center">
                      <div>
                        <h2 className="text-xl font-bold">2. Squad Roster</h2>
                        <p className="text-xs text-text-secondary mt-0.5">
                          Add at least {minRequiredSquad} players (including captain)
                        </p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={handleAddPlayer} className="text-accent hover:text-accent text-xs">
                        <Plus size={14} className="mr-1" /> Add Player
                      </Button>
                    </div>

                    <div className="space-y-3 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                      {/* Captain Row */}
                      <div className="flex gap-3 items-center bg-background/80 p-3 rounded-xl border border-accent/30">
                        <span className="text-[10px] font-black text-accent px-2 py-0.5 bg-accent/15 rounded">CAPTAIN</span>
                        <span className="font-semibold text-xs sm:text-sm flex-1">{user?.name} (You)</span>
                        <span className="text-xs text-text-secondary font-mono">{user?.position || 'PIVOT'}</span>
                      </div>

                      {/* Player Inputs */}
                      {players.map((player, index) => (
                        <div key={index} className="flex gap-2.5 items-center">
                          <div className="flex-1">
                            <Input 
                              placeholder={`Player ${index + 2} Full Name`}
                              value={player.name}
                              onChange={e => handlePlayerChange(index, 'name', e.target.value)}
                            />
                          </div>
                          <div className="w-28 sm:w-36">
                            <Select 
                              options={[
                                { value: 'PIVOT', label: 'Pivot (ST)' },
                                { value: 'ALA', label: 'Ala (Wing)' },
                                { value: 'FIXO', label: 'Fixo (DEF)' },
                                { value: 'GOALKEEPER', label: 'Goalkeeper' },
                                { value: 'UNIVERSAL', label: 'Universal' },
                              ]}
                              value={player.position}
                              onChange={val => handlePlayerChange(index, 'position', val)}
                            />
                          </div>
                          {players.length > (minRequiredSquad - 1) && (
                            <button 
                              type="button"
                              onClick={() => handleRemovePlayer(index)} 
                              className="p-2 text-text-secondary hover:text-danger hover:bg-danger/10 rounded-lg transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    {players.length < 12 && (
                      <Button variant="outline" className="w-full border-dashed text-xs" onClick={handleAddPlayer}>
                        <Plus size={14} className="mr-1.5" /> Add Another Squad Player
                      </Button>
                    )}

                    <div className="flex justify-between pt-4 border-t border-border/40">
                      <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
                      <Button variant="accent" onClick={handleNextStep} className="font-bold">
                        Next: Payment Terms <ArrowRight size={14} className="ml-1" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 3: Payment Options & Terms */}
                {step === 3 && (
                  <div className="space-y-6 animate-fade-in">
                    <div>
                      <h2 className="text-xl font-bold">3. Entry Fee &amp; Payment Options</h2>
                      <p className="text-text-secondary text-xs mt-0.5">
                        Choose to pay later before kickoff or attach payment proof now.
                      </p>
                    </div>

                    <div className="bg-background p-5 rounded-2xl border border-border text-center space-y-1">
                      <p className="text-xs text-text-secondary uppercase tracking-wider font-mono">Tournament Entry Fee</p>
                      <p className="text-3xl sm:text-4xl font-black text-accent">
                        {tournament.entryFee > 0 ? `PKR ${tournament.entryFee.toLocaleString()}` : 'FREE ENTRY'}
                      </p>
                    </div>

                    {/* Pay Later vs Upload Selection */}
                    {tournament.entryFee > 0 && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setPaymentOption('later')}
                            className={`p-4 rounded-xl border text-left transition-all ${
                              paymentOption === 'later'
                                ? 'bg-accent/10 border-accent text-text-primary shadow-[0_0_15px_rgba(0,255,102,0.15)]'
                                : 'bg-background border-border text-text-secondary hover:border-text-secondary'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-bold text-sm text-text-primary mb-1">
                              <Clock size={16} className={paymentOption === 'later' ? 'text-accent' : 'text-text-secondary'} />
                              Pay Later (Before Cutoff)
                            </div>
                            <p className="text-[11px] text-text-secondary">
                              Register now. Settle fee before <strong>{cutoffDate.toLocaleDateString()}</strong> (2 days prior to kickoff).
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPaymentOption('receipt')}
                            className={`p-4 rounded-xl border text-left transition-all ${
                              paymentOption === 'receipt'
                                ? 'bg-accent/10 border-accent text-text-primary shadow-[0_0_15px_rgba(0,255,102,0.15)]'
                                : 'bg-background border-border text-text-secondary hover:border-text-secondary'
                            }`}
                          >
                            <div className="flex items-center gap-2 font-bold text-sm text-text-primary mb-1">
                              <Upload size={16} className={paymentOption === 'receipt' ? 'text-accent' : 'text-text-secondary'} />
                              Upload Payment Proof Now
                            </div>
                            <p className="text-[11px] text-text-secondary">
                              Attach bank transfer screenshot or JazzCash / EasyPaisa receipt now.
                            </p>
                          </button>
                        </div>

                        {/* Optional Receipt Upload Box */}
                        {paymentOption === 'receipt' && (
                          <div className="space-y-3 pt-2">
                            <label className="block text-xs font-semibold text-text-primary">Upload Receipt Screenshot</label>
                            <div className="relative border-2 border-dashed border-border hover:border-accent transition-colors rounded-xl p-6 flex flex-col items-center justify-center bg-background group cursor-pointer overflow-hidden">
                              <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                              
                              {receiptBase64 ? (
                                <div className="relative w-full aspect-video">
                                  <img src={receiptBase64} alt="Receipt Preview" className="absolute inset-0 w-full h-full object-contain rounded-lg" />
                                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                                    <p className="text-white text-xs font-medium flex items-center gap-1.5"><Upload size={14}/> Change Receipt</p>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-center space-y-1.5 pointer-events-none">
                                  <div className="w-10 h-10 rounded-full bg-surface flex items-center justify-center mx-auto text-text-secondary group-hover:text-accent transition-colors">
                                    <Upload size={20} />
                                  </div>
                                  <p className="text-xs font-semibold text-text-primary">Click or drop receipt image</p>
                                  <p className="text-[10px] text-text-secondary">PNG, JPG up to 5MB</p>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="p-3 rounded-xl bg-background border border-border text-xs text-text-secondary flex items-start gap-2.5">
                      <Shield size={16} className="text-accent shrink-0 mt-0.5" />
                      <span>
                        Upon submission, your team request will be forwarded to the tournament organizer. Once the entry fee is verified, the admin will confirm your slot.
                      </span>
                    </div>

                    <div className="flex justify-between pt-4 border-t border-border/40">
                      <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
                      <Button 
                        variant="accent" 
                        onClick={handleSubmit} 
                        disabled={isSubmitting}
                        className="font-bold shadow-[0_0_15px_rgba(0,255,102,0.25)]"
                      >
                        {isSubmitting ? 'Submitting Registration...' : 'Confirm & Submit Squad'}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Step 4: Success Confirmation */}
                {step === 4 && (
                  <div className="text-center py-8 space-y-6 animate-scale-in">
                    <div className="w-20 h-20 bg-accent/20 border border-accent/40 text-accent rounded-full flex items-center justify-center mx-auto shadow-[0_0_25px_rgba(0,255,102,0.3)]">
                      <CheckCircle size={40} />
                    </div>
                    <div className="space-y-2 max-w-md mx-auto">
                      <h2 className="text-2xl font-black text-text-primary">Squad Registration Submitted!</h2>
                      <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                        Your squad <strong className="text-text-primary">{teamDetails.name}</strong> has been registered for <strong className="text-accent">{tournament.name}</strong>.
                      </p>
                      <div className="p-3 rounded-xl bg-background border border-border text-xs text-text-secondary mt-3">
                        Status: <strong className="text-warning font-bold">Pending Payment &amp; Admin Confirmation</strong>. Please settle your fee at least 2 days prior to kickoff.
                      </div>
                    </div>
                    
                    <div className="flex justify-center gap-3 pt-2">
                      <Button variant="outline" onClick={() => navigate('/tournaments')}>
                        Browse Tournaments
                      </Button>
                      <Button variant="accent" onClick={() => navigate('/payments')} className="font-bold">
                        <CreditCard size={15} className="mr-1.5" /> View My Payments
                      </Button>
                    </div>
                  </div>
                )}

              </Card>
            </div>
          </div>
        )}
      </div>
    </PullToRefresh>
  );
}
