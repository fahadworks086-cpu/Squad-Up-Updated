import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Table } from '../../components/ui/Table';
import { Avatar } from '../../components/ui/Avatar';
import { Modal } from '../../components/ui/Modal';
import { useQuery } from '@tanstack/react-query';
import { playersApi, chatApi } from '../../services/api';

export default function PlayersPage() {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const { data: response, isLoading } = useQuery({
    queryKey: ['players'],
    queryFn: async () => {
      const res = await playersApi.getAll();
      return res.data;
    }
  });
  
  const players = response || [];

  const { data: statsResponse, isLoading: isStatsLoading } = useQuery({
    queryKey: ['playerStats', selectedPlayerId],
    queryFn: async () => {
      if (!selectedPlayerId) return null;
      const res = await playersApi.getStats(selectedPlayerId);
      return res.data;
    },
    enabled: !!selectedPlayerId
  });

  const stats = statsResponse;

  const columns = [
    { 
      key: 'player', 
      header: 'Player',
      render: (item: any) => (
        <div className="flex items-center gap-3">
          <Avatar name={item.name || item.id} size="sm" />
          <span className="font-semibold cursor-pointer hover:text-accent transition-colors" onClick={() => setSelectedPlayerId(item.id)}>
            {item.name || item.id}
          </span>
        </div>
      )
    },
    { 
      key: 'team', 
      header: 'Current Team',
      render: (item: any) => item.team?.name || 'Free Agent'
    },
    { 
      key: 'position', 
      header: 'Position',
      render: (item: any) => item.position || '-'
    },
    { 
      key: 'number', 
      header: 'G / A',
      render: (item: any) => `${item.stats?.goals || 0} / ${item.stats?.assists || 0}`
    },
    { 
      key: 'rating', 
      header: 'Rating',
      render: (item: any) => (
        <span className="font-mono text-accent bg-accent/10 px-2 py-1 rounded">
          {item.stats?.avgRating || 'N/A'}
        </span>
      )
    },
    { 
      key: 'potms', 
      header: 'POTMs',
      render: (item: any) => item.stats?.potms || 0
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Players</h1>
        <p className="text-text-secondary mt-1 text-xs sm:text-sm">Directory of all registered players and performance statistics.</p>
      </div>

      <div>
        {isLoading ? (
          <div className="text-center py-8 text-text-secondary bg-surface rounded-xl border border-border">Loading players...</div>
        ) : (
          <Table
            columns={columns}
            data={players}
            keyExtractor={(item: any) => item.id}
          />
        )}
      </div>

      <Modal isOpen={!!selectedPlayerId} onClose={() => setSelectedPlayerId(null)} title="Player Stats">
        {isStatsLoading ? (
          <div className="text-center py-8 text-text-secondary">Loading stats...</div>
        ) : stats ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Card className="p-4 bg-background border-border">
                <div className="text-sm text-text-secondary">Goals</div>
                <div className="text-2xl font-bold text-accent">{stats.goals || 0}</div>
              </Card>
              <Card className="p-4 bg-background border-border">
                <div className="text-sm text-text-secondary">Assists</div>
                <div className="text-2xl font-bold text-accent">{stats.assists || 0}</div>
              </Card>
              <Card className="p-4 bg-background border-border">
                <div className="text-sm text-text-secondary">Yellow Cards</div>
                <div className="text-2xl font-bold text-[#EAB308]">{stats.yellowCards || 0}</div>
              </Card>
              <Card className="p-4 bg-background border-border">
                <div className="text-sm text-text-secondary">Red Cards</div>
                <div className="text-2xl font-bold text-danger">{stats.redCards || 0}</div>
              </Card>
              <Card className="p-4 bg-background border-border">
                <div className="text-sm text-text-secondary">Avg Rating</div>
                <div className="text-2xl font-bold text-accent">{stats.avgRating || 'N/A'}</div>
              </Card>
              <Card className="p-4 bg-background border-border">
                <div className="text-sm text-text-secondary">POTM Awards</div>
                <div className="text-2xl font-bold text-[#EAB308]">{stats.potms || 0}</div>
              </Card>
            </div>
            {stats.player && (
              <div className="mt-4 pt-4 border-t border-border space-y-3">
                <div className="text-sm text-text-secondary">
                  <p>Team: {stats.player.team?.name || 'Free Agent'}</p>
                  <p>Position: {stats.player.position || 'PIV'}</p>
                  <p>Jersey: #{stats.player.jerseyNumber || 10}</p>
                </div>

                <Button
                  variant="accent"
                  className="w-full font-bold flex items-center justify-center gap-2 text-xs"
                  onClick={async () => {
                    if (!selectedPlayerId) return;
                    try {
                      const res = await chatApi.getOrCreateDirect(selectedPlayerId);
                      const convoId = res.data?.conversation?.id;
                      setSelectedPlayerId(null);
                      if (convoId) {
                        window.location.href = `/inbox?conversationId=${convoId}`;
                      } else {
                        window.location.href = '/inbox';
                      }
                    } catch (err) {
                      console.error('Failed to open DM:', err);
                      window.location.href = '/inbox';
                    }
                  }}
                >
                  <span>Send Direct Message (DM) 💬</span>
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-text-secondary">Failed to load stats.</div>
        )}
      </Modal>
    </div>
  );
}
