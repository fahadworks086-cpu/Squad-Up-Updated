import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fixturesApi, tournamentsApi, matchesApi } from '../../services/api';
import { Play, Trophy, MapPin, Loader2, Calendar } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { MatchStatus } from '@squadup/types';

export default function FixturesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
  
  const [selectedTournamentId, setSelectedTournamentId] = useState<string>('');

  const { data: tournamentsResponse } = useQuery({
    queryKey: ['tournaments'],
    queryFn: async () => {
      const res = await tournamentsApi.getAll();
      return res.data;
    }
  });
  const tournaments = tournamentsResponse || [];

  // Update selected tournament id when tournaments load if empty
  React.useEffect(() => {
    if (tournaments.length > 0 && !selectedTournamentId) {
      setSelectedTournamentId(tournaments[0].id);
    }
  }, [tournaments, selectedTournamentId]);

  const { data: fixturesResponse, isLoading } = useQuery({
    queryKey: ['fixtures', selectedTournamentId],
    queryFn: async () => {
      if (!selectedTournamentId) return null;
      // Get all matches for this tournament
      const res = await matchesApi.getAll(selectedTournamentId);
      return res.data;
    },
    enabled: !!selectedTournamentId
  });

  const fixtures = fixturesResponse || [];

  const generateMutation = useMutation({
    mutationFn: () => fixturesApi.generate({ tournamentId: selectedTournamentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['fixtures', selectedTournamentId] });
      addToast({ type: 'success', title: 'Fixtures generated successfully' });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to generate fixtures (Tournament might need to be published)' });
    }
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Fixtures & Matches</h1>
          <p className="text-text-secondary mt-1">Manage scheduled kickoffs and live match centers.</p>
        </div>
        
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          {tournaments.length > 0 && (
            <Select 
              value={selectedTournamentId}
              onChange={(val) => setSelectedTournamentId(val as string)}
              options={tournaments.map((t: any) => ({ value: t.id, label: t.name }))}
            />
          )}
          
          {isAdmin && (
            <Button 
              variant="accent" 
              onClick={() => generateMutation.mutate()}
              disabled={!selectedTournamentId || generateMutation.isPending}
              className="flex-shrink-0"
            >
              {generateMutation.isPending ? <Loader2 className="animate-spin" size={16} /> : (
                <div className="flex items-center gap-2">
                  <Calendar size={16} /> Generate Season Fixtures
                </div>
              )}
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center py-12 text-text-secondary">Loading matches...</div>
        ) : fixtures.length === 0 ? (
          <div className="text-center py-24 text-text-secondary bg-surface border border-dashed border-border rounded-2xl">
            No fixtures scheduled.
          </div>
        ) : (
          fixtures.map((match: any) => (
            <Card key={match.id} className="p-3.5 sm:p-4 border-border bg-surface flex flex-col md:flex-row justify-between items-center gap-3 sm:gap-4">
              <div className="flex items-center gap-2 text-xs text-text-secondary w-full md:w-auto text-left">
                <Trophy size={14} className="text-accent flex-shrink-0" /> Round {match.round || 1} • {match.stage}
              </div>

              <div className="flex items-center gap-2 sm:gap-4 md:gap-8 justify-center my-1 md:my-0 w-full md:flex-1">
                <span className="font-bold text-text-primary text-sm sm:text-base md:text-lg flex-1 sm:w-32 text-right truncate" title={match.homeTeam?.name}>
                  {match.homeTeam?.name || 'TBD'}
                </span>
                <span className="bg-background border border-border px-2.5 sm:px-4 py-1 rounded font-mono text-xs sm:text-sm font-semibold flex-shrink-0">
                  {match.status === MatchStatus.SCHEDULED ? 'VS' : `${match.homeScore} - ${match.awayScore}`}
                </span>
                <span className="font-bold text-text-primary text-sm sm:text-base md:text-lg flex-1 sm:w-32 text-left truncate" title={match.awayTeam?.name}>
                  {match.awayTeam?.name || 'TBD'}
                </span>
              </div>

              <div className="flex items-center gap-3 sm:gap-4 w-full md:w-auto justify-between md:justify-end pt-2 md:pt-0 border-t md:border-t-0 border-border/50">
                <div className="text-left md:text-right flex flex-col items-start md:items-end">
                  {match.scheduledAt && (
                    <span className="block text-xs sm:text-sm font-semibold text-text-primary">
                      {new Date(match.scheduledAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </span>
                  )}
                  {match.venue && (
                    <span className="text-[11px] sm:text-xs text-text-secondary flex items-center gap-1 mt-0.5">
                      <MapPin size={10} /> {match.venue.name}
                    </span>
                  )}
                </div>
                
                {match.status === MatchStatus.SCHEDULED && (
                  <Button variant="accent" size="sm" className="flex items-center gap-1.5 flex-shrink-0" onClick={() => navigate(`/matches/${match.id}`)}>
                    <Play size={12} /> Start Match
                  </Button>
                )}
                {match.status === MatchStatus.LIVE && (
                  <Button variant="danger" size="sm" className="flex items-center gap-1.5 animate-pulse flex-shrink-0" onClick={() => navigate(`/matches/${match.id}`)}>
                    <Play size={12} /> Match Live
                  </Button>
                )}
                {match.status === MatchStatus.COMPLETED && (
                  <Button variant="outline" size="sm" className="flex items-center gap-1.5 flex-shrink-0" onClick={() => navigate(`/matches/${match.id}`)}>
                    View Stats
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
