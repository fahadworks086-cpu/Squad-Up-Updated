import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '../../components/ui/Card';
import { Table } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { refereesApi } from '../../services/api';
import { useUIStore } from '../../stores/uiStore';
import { Award, Plus, Trash2 } from 'lucide-react';

export default function RefereesPage() {
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newUserId, setNewUserId] = useState('');

  const { data: referees, isLoading } = useQuery({
    queryKey: ['referees'],
    queryFn: async () => (await refereesApi.getAll()).data,
  });

  const deleteMutation = useMutation({
    mutationFn: refereesApi.delete,
    onSuccess: () => {
      addToast({ title: 'Referee removed successfully', type: 'success' });
      queryClient.invalidateQueries({ queryKey: ['referees'] });
    },
    onError: () => addToast({ title: 'Failed to remove referee', type: 'error' })
  });

  const addMutation = useMutation({
    mutationFn: refereesApi.create,
    onSuccess: () => {
      addToast({ title: 'Referee added successfully', type: 'success' });
      setIsModalOpen(false);
      setNewUserId('');
      queryClient.invalidateQueries({ queryKey: ['referees'] });
    },
    onError: () => addToast({ title: 'Failed to add referee', type: 'error' })
  });

  const columns = [
    { key: 'name', header: 'Referee Name' },
    { key: 'rating', header: 'Rating', render: (item: any) => `${item.rating || 5.0} ⭐` },
    { key: 'matchesOfficiated', header: 'Matches' },
    { 
      key: 'status', 
      header: 'Status',
      render: (item: any) => (
        <Badge variant={item.isSuspended ? 'danger' : 'success'}>
          {item.isSuspended ? 'Suspended' : 'Active'}
        </Badge>
      )
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: any) => (
        <Button variant="danger" size="sm" onClick={() => deleteMutation.mutate(item.id)}>
          <Trash2 size={14} />
        </Button>
      )
    }
  ];

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    addMutation.mutate({ userId: newUserId });
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Referees</h1>
          <p className="text-text-secondary mt-1 text-xs sm:text-sm">Manage officials, performance histories, and assignments.</p>
        </div>
        <Button variant="accent" className="w-full sm:w-auto flex items-center justify-center gap-2" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> Add Referee
        </Button>
      </div>

      <Card className="p-4 sm:p-6 border-border bg-surface">
        {isLoading ? (
          <div className="text-text-secondary">Loading referees...</div>
        ) : (
          <Table
            columns={columns}
            data={referees || []}
            keyExtractor={(item: any) => item.id}
            emptyMessage="No referees registered yet."
          />
        )}
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Referee">
        <form onSubmit={handleAdd} className="space-y-4">
          <Input 
            label="User Email or ID" 
            placeholder="Enter the Email or UUID of the User" 
            value={newUserId}
            onChange={(e) => setNewUserId(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2 mt-6">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" isLoading={addMutation.isPending}>Add Referee</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
