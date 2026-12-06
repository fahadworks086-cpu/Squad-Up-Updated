import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Play, Pause, Square, Activity } from 'lucide-react';
import { matchesApi } from '../../services/api';
import { useUIStore } from '../../stores/uiStore';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MatchStatus, MatchEventType } from '@squadup/types';

export default function MatchCenterPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState<Socket | null>(null);
  const { addToast } = useUIStore();
  
  const { data: response, isLoading } = useQuery({
    queryKey: ['match', id],
    queryFn: async () => {
      if (!id) return null;
      const res = await matchesApi.getById(id);
      return res.data;
    },
    enabled: !!id
  });

  const match = response;

  const [liveStatus, setLiveStatus] = useState<MatchStatus>(MatchStatus.SCHEDULED);
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [events, setEvents] = useState<any[]>([]);

  // Timer state
  const [totalSeconds, setTotalSeconds] = useState(0);
  const matchMinutes = Math.floor(totalSeconds / 60);
  const matchSeconds = totalSeconds % 60;

  // Event Modal state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventType, setEventType] = useState<MatchEventType>(MatchEventType.GOAL);
  const [eventTeamId, setEventTeamId] = useState('');
  const [eventTeamName, setEventTeamName] = useState('');
  const [primaryPlayerId, setPrimaryPlayerId] = useState('');
  const [secondaryPlayerId, setSecondaryPlayerId] = useState('');

  // POTM Modal state
  const [potmModalOpen, setPotmModalOpen] = useState(false);
  const [potmPlayerId, setPotmPlayerId] = useState('');

  // Initialize state when match loads
  useEffect(() => {
    if (match) {
      setLiveStatus(match.status);
      setHomeScore(match.homeScore);
      setAwayScore(match.awayScore);
      setEvents(match.events || []);
    }
  }, [match]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    
    const storedBase = localStorage.getItem(`match_${id}_baseTime`);
    const storedAccumulated = localStorage.getItem(`match_${id}_accumulatedSeconds`) || '0';
    const accumulated = parseInt(storedAccumulated, 10);
    
    if (liveStatus === MatchStatus.LIVE || liveStatus === MatchStatus.EXTRA_TIME) {
      if (!storedBase) {
        localStorage.setItem(`match_${id}_baseTime`, Date.now().toString());
      }
      
      interval = setInterval(() => {
        const base = parseInt(localStorage.getItem(`match_${id}_baseTime`) || Date.now().toString(), 10);
        const acc = parseInt(localStorage.getItem(`match_${id}_accumulatedSeconds`) || '0', 10);
        const elapsed = Math.floor((Date.now() - base) / 1000);
        setTotalSeconds(acc + elapsed);
      }, 1000);
    } else {
      if (storedBase) {
         const base = parseInt(storedBase, 10);
         const elapsed = Math.floor((Date.now() - base) / 1000);
         const newAcc = accumulated + elapsed;
         localStorage.setItem(`match_${id}_accumulatedSeconds`, newAcc.toString());
         localStorage.removeItem(`match_${id}_baseTime`);
         setTotalSeconds(newAcc);
      } else {
         setTotalSeconds(accumulated);
      }
    }
    
    return () => clearInterval(interval);
  }, [liveStatus, id]);

  useEffect(() => {
    if (!id) return;
    
    // Connect to websocket gateway
    const apiUrl = (import.meta as any).env.VITE_API_URL || 'http://localhost:3001/api';
    const socketUrl = apiUrl.replace('/api', '/matches');
    // The server only accepts connections that present the login token. The callback is read again on every reconnect.
    const s = io(socketUrl, {
      transports: ['websocket'],
      auth: (cb: (data: { token: string | null }) => void) =>
        cb({ token: localStorage.getItem('squadup_token') }),
    });
    setSocket(s);

    s.on('connect_error', (err: Error) => {
      // A rejected login will not fix itself by retrying.
      if (err.message === 'Unauthorized') s.disconnect();
    });

    s.on('connect', () => {
      s.emit('joinMatch', id);
    });

    s.on('scoreUpdate', (data: any) => {
      setHomeScore(data.homeScore);
      setAwayScore(data.awayScore);
      setLiveStatus(data.status);
    });

    s.on('matchEvent', (newEvent: any) => {
      setEvents((prev) => [newEvent, ...prev].sort((a, b) => b.minute - a.minute)); // sort descending
    });

    return () => {
      s.emit('leaveMatch', id);
      s.disconnect();
    };
  }, [id]);

  const handleUpdateStatus = async (status: MatchStatus) => {
    if (status === MatchStatus.COMPLETED) {
      setPotmModalOpen(true);
      return;
    }
    await executeUpdateStatus(status);
  };

  const executeUpdateStatus = async (status: MatchStatus, potmId?: string) => {
    try {
      if (!id) return;
      await matchesApi.updateStatus(id, status, potmId);
      // Let websocket handle the state update if it works, but optimistically update here just in case
      setLiveStatus(status);
      addToast({ title: `Match status updated to ${status}`, type: 'success' });
      queryClient.invalidateQueries({ queryKey: ['match', id] });
      queryClient.invalidateQueries({ queryKey: ['fixtures'] });
      setPotmModalOpen(false);
    } catch (err) {
      addToast({ title: 'Failed to update match status', type: 'error' });
    }
  };

  const addEvent = async (type: MatchEventType, teamId: string, teamName: string) => {
    try {
      if (!id) return;
      
    const newEventData = {
      type,
      teamId,
      teamPlayerId: undefined, // Default for other events
      minute: matchMinutes || 1, // Use timer minute
      notes: `${type} by ${teamName}`,
    };

      await matchesApi.addEvent(id, newEventData);
      addToast({ title: `${type} added for ${teamName}`, type: 'success' });
    } catch (err: any) {
      addToast({ title: err.response?.data?.message || `Failed to add ${type}`, type: 'error' });
    }
  };

  const openEventModal = (type: MatchEventType, teamId: string, teamName: string) => {
    setEventType(type);
    setEventTeamId(teamId);
    setEventTeamName(teamName);
    setPrimaryPlayerId('');
    setSecondaryPlayerId('');
    setEventModalOpen(true);
  };

  const submitEvent = async () => {
    if (!id) return;
    try {
      const selectedTeam = eventTeamId === match.homeTeamId ? match.homeTeam : match.awayTeam;
      const primaryPlayer = selectedTeam.players?.find((p: any) => p.id === primaryPlayerId);
      const secondaryPlayer = selectedTeam.players?.find((p: any) => p.id === secondaryPlayerId);
      
      let notes = `${eventType} by ${primaryPlayer?.playerName || primaryPlayer?.player?.name || 'Unknown'}`;
      if (eventType === MatchEventType.GOAL && secondaryPlayer) {
        notes += ` (Assist: ${secondaryPlayer?.playerName || secondaryPlayer?.player?.name})`;
      }

      const newEventData = {
        type: eventType,
        teamId: eventTeamId,
        teamPlayerId: primaryPlayerId || undefined,
        minute: matchMinutes || 1,
        notes,
      };

      await matchesApi.addEvent(id, newEventData);
      
      // Fire a separate ASSIST event if applicable
      if (eventType === MatchEventType.GOAL && secondaryPlayerId) {
        const assistNotes = `ASSIST by ${secondaryPlayer?.playerName || secondaryPlayer?.player?.name || 'Unknown'}`;
        await matchesApi.addEvent(id, {
          type: MatchEventType.ASSIST,
          teamId: eventTeamId,
          teamPlayerId: secondaryPlayerId,
          minute: matchMinutes || 1,
          notes: assistNotes,
        });
      }

      addToast({ title: `${eventType} added for ${eventTeamName}`, type: 'success' });
      setEventModalOpen(false);
    } catch (err: any) {
      addToast({ title: err.response?.data?.message || `Failed to add ${eventType}`, type: 'error' });
    }
  };

  if (isLoading) {
    return <div className="text-center py-12 text-text-secondary">Loading match...</div>;
  }

  if (!match) {
    return <div className="text-center py-12 text-text-secondary">Match not found.</div>;
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <Button variant="outline" onClick={() => navigate('/fixtures')}>← Back to Fixtures</Button>
        <Badge variant={liveStatus === MatchStatus.LIVE ? 'danger' : 'default'} className="text-sm px-3 py-1">
          {liveStatus}
        </Badge>
      </div>

      {/* Scoreboard */}
      <Card className="p-8 border-border bg-surface/90 relative overflow-hidden">
        <div className="flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="text-center w-full md:w-1/3">
            <span className="block text-2xl font-bold text-text-primary">{match.homeTeam?.name || 'TBD'}</span>
          </div>

          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-6 text-center justify-center">
              <span className="text-5xl font-extrabold text-text-primary tracking-wider">{homeScore}</span>
              <span className="text-text-secondary text-lg font-mono px-3 py-1 bg-background border border-border rounded">VS</span>
              <span className="text-5xl font-extrabold text-text-primary tracking-wider">{awayScore}</span>
            </div>
            
            <div className="mt-4 bg-background border border-border px-6 py-2 rounded-xl text-3xl font-mono text-accent tracking-widest font-bold">
              {String(matchMinutes).padStart(2, '0')}:{String(matchSeconds).padStart(2, '0')}
            </div>
          </div>

          <div className="text-center w-full md:w-1/3">
            <span className="block text-2xl font-bold text-text-primary">{match.awayTeam?.name || 'TBD'}</span>
          </div>
        </div>
      </Card>

      {/* Controller Buttons */}
      <Card className="p-6 border-border bg-surface">
        <h3 className="text-lg font-bold mb-4">Live Match Control Panel</h3>
        <div className="flex flex-wrap gap-4">
          {liveStatus === MatchStatus.SCHEDULED && (
            <Button variant="accent" onClick={() => handleUpdateStatus(MatchStatus.LIVE)} className="flex items-center gap-2">
              <Play size={16} /> Start Match
            </Button>
          )}
          {(liveStatus === MatchStatus.LIVE || liveStatus === MatchStatus.EXTRA_TIME) && (
            <>
              <Button variant="outline" onClick={() => handleUpdateStatus(MatchStatus.HALF_TIME)} className="flex items-center gap-2">
                <Pause size={16} /> Pause (Half Time)
              </Button>
              <Button variant="danger" onClick={() => handleUpdateStatus(MatchStatus.COMPLETED)} className="flex items-center gap-2">
                <Square size={16} /> End Match
              </Button>
            </>
          )}
          {liveStatus === MatchStatus.HALF_TIME && (
            <Button variant="accent" onClick={() => handleUpdateStatus(MatchStatus.LIVE)} className="flex items-center gap-2">
              <Play size={16} /> Resume Match
            </Button>
          )}
        </div>

        {(liveStatus === MatchStatus.LIVE || liveStatus === MatchStatus.EXTRA_TIME) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 pt-6 border-t border-border">
            <div className="space-y-4">
              <h4 className="font-semibold text-sm text-text-secondary">{match.homeTeam?.name} Actions</h4>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => openEventModal(MatchEventType.GOAL, match.homeTeamId, match.homeTeam?.name)}>Goal (+1)</Button>
                <Button size="sm" variant="outline" onClick={() => openEventModal(MatchEventType.YELLOW_CARD, match.homeTeamId, match.homeTeam?.name)}>Yellow Card</Button>
                <Button size="sm" variant="danger" onClick={() => openEventModal(MatchEventType.RED_CARD, match.homeTeamId, match.homeTeam?.name)}>Red Card</Button>
                <Button size="sm" variant="outline" onClick={() => addEvent(MatchEventType.OWN_GOAL, match.homeTeamId, match.homeTeam?.name)}>Own Goal (To Away)</Button>
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="font-semibold text-sm text-text-secondary">{match.awayTeam?.name} Actions</h4>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => openEventModal(MatchEventType.GOAL, match.awayTeamId, match.awayTeam?.name)}>Goal (+1)</Button>
                <Button size="sm" variant="outline" onClick={() => openEventModal(MatchEventType.YELLOW_CARD, match.awayTeamId, match.awayTeam?.name)}>Yellow Card</Button>
                <Button size="sm" variant="danger" onClick={() => openEventModal(MatchEventType.RED_CARD, match.awayTeamId, match.awayTeam?.name)}>Red Card</Button>
                <Button size="sm" variant="outline" onClick={() => addEvent(MatchEventType.OWN_GOAL, match.awayTeamId, match.awayTeam?.name)}>Own Goal (To Home)</Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Match Timeline events */}
      <Card className="p-6 border-border bg-surface">
        <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Activity size={18} className="text-accent" /> Live Timeline & Events
        </h3>
        <div className="space-y-4">
          {events.length === 0 ? (
            <p className="text-sm text-text-secondary">No match events recorded yet.</p>
          ) : (
            events.map((event: any) => (
              <div key={event.id} className="flex gap-4 border-l-2 border-accent/50 pl-4 py-1">
                <span className="font-bold text-xs text-accent mt-0.5">{event.minute}'</span>
                <div>
                  <p className="text-sm text-text-primary font-medium">{event.type}</p>
                  <p className="text-xs text-text-secondary">{event.notes}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal isOpen={eventModalOpen} onClose={() => setEventModalOpen(false)} title={`Add ${eventType} for ${eventTeamName}`}>
        <div className="space-y-4 pt-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">Player</label>
            <Select 
              value={primaryPlayerId} 
              onChange={(val) => setPrimaryPlayerId(val as string)}
              options={[
                { value: '', label: 'Select Player' },
                ...(eventTeamId === match.homeTeamId ? match.homeTeam?.players : match.awayTeam?.players)?.map((p: any) => ({
                  value: p.id,
                  label: p.playerName || p.player?.name || 'Unknown Player'
                })) || []
              ]}
            />
          </div>
          {eventType === MatchEventType.GOAL && (
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1">Assist (Optional)</label>
              <Select 
                value={secondaryPlayerId} 
                onChange={(val) => setSecondaryPlayerId(val as string)}
                options={[
                  { value: '', label: 'Select Player (Optional)' },
                  ...(eventTeamId === match.homeTeamId ? match.homeTeam?.players : match.awayTeam?.players)?.map((p: any) => ({
                    value: p.id,
                    label: p.playerName || p.player?.name || 'Unknown Player'
                  })) || []
                ]}
              />
            </div>
          )}
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="outline" onClick={() => setEventModalOpen(false)}>Cancel</Button>
            <Button variant="accent" onClick={submitEvent} disabled={!primaryPlayerId}>Submit {eventType}</Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={potmModalOpen} onClose={() => setPotmModalOpen(false)} title="End Match & Select POTM">
        <div className="space-y-4 pt-4">
          <p className="text-sm text-text-secondary">
            Are you sure you want to end this match? Select the Player of the Match before concluding.
          </p>
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1">Player of the Match (Optional)</label>
            <Select 
              value={potmPlayerId} 
              onChange={(val) => setPotmPlayerId(val as string)}
              options={[
                { value: '', label: 'No POTM Selected' },
                ...(match.homeTeam?.players || []).map((p: any) => ({
                  value: p.id,
                  label: `[${match.homeTeam.name}] ${p.playerName || p.player?.name || 'Unknown'}`
                })),
                ...(match.awayTeam?.players || []).map((p: any) => ({
                  value: p.id,
                  label: `[${match.awayTeam.name}] ${p.playerName || p.player?.name || 'Unknown'}`
                }))
              ]}
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <Button variant="outline" onClick={() => setPotmModalOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => executeUpdateStatus(MatchStatus.COMPLETED, potmPlayerId)}>End Match</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
