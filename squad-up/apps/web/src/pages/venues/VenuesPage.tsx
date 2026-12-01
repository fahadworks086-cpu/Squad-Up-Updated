import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { venuesApi } from '../../services/api';
import { Plus, MapPin, DollarSign, Users, Trash2, Edit2 } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';

export default function VenuesPage() {
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    price: 0,
    capacity: 0,
    hasParking: false
  });

  const { data: response, isLoading } = useQuery({
    queryKey: ['venues'],
    queryFn: async () => {
      const res = await venuesApi.getAll();
      return res.data;
    }
  });
  
  const venues = response || [];

  const addMutation = useMutation({
    mutationFn: (data: any) => {
      const payload = {
        ...data,
        price: parseFloat(data.price.toString()) || 0,
        capacity: parseInt(data.capacity.toString()) || 0
      };
      return editId ? venuesApi.update(editId, payload) : venuesApi.create(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      addToast({ type: 'success', title: editId ? 'Venue updated' : 'Venue created' });
      setIsModalOpen(false);
      resetForm();
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to save venue' });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => venuesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      addToast({ type: 'success', title: 'Venue deleted' });
    }
  });

  const resetForm = () => {
    setFormData({ name: '', address: '', price: 0, capacity: 0, hasParking: false });
    setEditId(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addMutation.mutate(formData);
  };

  const handleEdit = (v: any) => {
    setFormData({
      name: v.name,
      address: v.address || '',
      price: v.price || 0,
      capacity: v.capacity || 0,
      hasParking: v.hasParking || false
    });
    setEditId(v.id);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Venues</h1>
          <p className="text-text-secondary mt-1 text-xs sm:text-sm">Manage grounds, addresses, and booking rates.</p>
        </div>
        <Button variant="accent" className="w-full sm:w-auto flex items-center justify-center gap-2" onClick={() => {
          resetForm();
          setIsModalOpen(true);
        }}>
          <Plus size={16} /> Add Venue
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-12 text-text-secondary">Loading venues...</div>
      ) : venues.length === 0 ? (
        null
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
          {venues.map((venue: any) => (
            <Card key={venue.id} className="p-4 sm:p-6 border-border bg-surface flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-xl font-bold text-text-primary">{venue.name}</h3>
                  <div className="flex gap-2">
                    <button onClick={() => deleteMutation.mutate(venue.id)} className="p-1.5 rounded bg-background hover:bg-border text-text-secondary hover:text-danger transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-text-secondary flex items-center gap-1.5 mb-4">
                  <MapPin size={14} /> {venue.address || 'No address provided'}
                </p>

                <div className="grid grid-cols-2 gap-4 mt-6 text-sm text-text-secondary">
                  <div className="flex items-center gap-2">
                    <DollarSign size={16} className="text-accent" />
                    <span>Rate: <strong className="text-text-primary">PKR {venue.price}/hr</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-accent" />
                    <span>Capacity: <strong className="text-text-primary">{venue.capacity} pax</strong></span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-border flex justify-end gap-3">
                <Button variant="outline" size="sm" onClick={() => handleEdit(venue)}>Edit Details</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editId ? "Edit Venue" : "Add Venue"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Venue Name" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required />
          <Input label="Address" value={formData.address} onChange={(e) => setFormData({...formData, address: e.target.value})} required />
          
          <div className="grid grid-cols-2 gap-4">
            <Input label="Hourly Rate (PKR)" type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value as any})} required />
            <Input label="Capacity (Persons)" type="number" value={formData.capacity} onChange={(e) => setFormData({...formData, capacity: e.target.value as any})} />
          </div>

          <div className="flex items-center gap-2 mt-2">
            <input type="checkbox" id="hasParking" checked={formData.hasParking} onChange={(e) => setFormData({...formData, hasParking: e.target.checked})} className="rounded bg-background border-border text-accent" />
            <label htmlFor="hasParking" className="text-sm text-text-primary">Has Parking</label>
          </div>

          <div className="flex gap-3 justify-end mt-6">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={addMutation.isPending}>{editId ? 'Save Changes' : 'Create'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
