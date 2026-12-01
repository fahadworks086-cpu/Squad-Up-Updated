import React, { useState } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { authApi } from '../../services/api';

export default function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const { addToast } = useUIStore();
  const [name, setName] = useState(user?.name || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      const res = await authApi.updateProfile({ name });
      setUser(res.data);
      addToast({ title: 'Profile updated successfully', type: 'success' });
    } catch (err) {
      addToast({ title: 'Failed to update profile', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">System Settings</h1>
        <p className="text-text-secondary mt-1 text-xs sm:text-sm">Configure your profile and system preferences.</p>
      </div>

      <Card className="p-4 sm:p-6 border-border bg-surface space-y-6">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-text-primary mb-4">My Profile</h3>
          <div className="space-y-4 max-w-sm">
            <Input label="Email Address" value={user?.email || ''} disabled />
            <Input label="Role" value={user?.role || ''} disabled />
            <Input label="Display Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Button variant="accent" size="sm" onClick={handleSaveProfile} disabled={isSaving || !name || name === user?.name}>
              {isSaving ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        </div>

        <div className="pt-6 border-t border-border">
          <h3 className="text-base sm:text-lg font-bold text-text-primary mb-2">Data & Privacy</h3>
          <p className="text-xs sm:text-sm text-text-secondary mb-4">You can download your account data or request deletion.</p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <Button variant="outline" size="sm">Download My Data</Button>
            <Button variant="danger" size="sm">Request Account Deletion</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
