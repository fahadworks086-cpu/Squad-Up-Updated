import React, { useState, useMemo } from 'react';
import { Card } from '../../components/ui/Card';
import { Table } from '../../components/ui/Table';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { paymentsApi, tournamentsApi, teamsApi } from '../../services/api';
import { 
  Plus, 
  Check, 
  X, 
  CreditCard, 
  Upload, 
  Clock, 
  Shield, 
  CheckCircle2, 
  AlertCircle, 
  Building2, 
  Smartphone, 
  DollarSign, 
  Trophy,
  ExternalLink,
  Receipt,
  Copy,
  CheckCheck,
  Filter
} from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { PaymentMethod, PaymentStatus } from '@squadup/types';
import { fileToBase64 } from '../../lib/utils';
import { triggerHaptic } from '../../lib/native';
import PullToRefresh from '../../components/common/PullToRefresh';

export default function PaymentsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { addToast } = useUIStore();
  
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [viewReceiptUrl, setViewReceiptUrl] = useState<string | null>(null);
  const [uploadReceiptModal, setUploadReceiptModal] = useState<{ id: string; tournamentName?: string; amount?: number } | null>(null);
  const [receiptBase64, setReceiptBase64] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');

  const [formData, setFormData] = useState({ 
    tournamentId: '', 
    teamId: '', 
    amount: 0, 
    method: PaymentMethod.CASH 
  });

  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  // Fetch Payments (For admins: all payments; For players: their own payments)
  const { data: response, isLoading } = useQuery({
    queryKey: ['payments', user?.id],
    queryFn: async () => {
      const res = await paymentsApi.getAll();
      return res.data;
    }
  });
  const payments: any[] = response || [];

  const { data: tournamentsRes } = useQuery({
    queryKey: ['tournaments'],
    queryFn: async () => {
      const res = await tournamentsApi.getAll();
      return res.data;
    },
    enabled: isAdmin,
  });
  const tournaments = tournamentsRes || [];

  const { data: teamsRes } = useQuery({
    queryKey: ['teams'],
    queryFn: async () => {
      const res = await teamsApi.getAll();
      return res.data;
    },
    enabled: isAdmin,
  });
  const teams = teamsRes || [];

  const addMutation = useMutation({
    mutationFn: (data: any) => {
      return paymentsApi.create({
        ...data,
        amount: parseFloat(data.amount.toString())
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ type: 'success', title: 'Payment recorded successfully' });
      setIsRecordModalOpen(false);
      setFormData({ tournamentId: '', teamId: '', amount: 0, method: PaymentMethod.CASH });
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to record payment' });
    }
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => paymentsApi.approve(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['tournaments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ type: 'success', title: 'Payment approved & squad confirmed!' });
    },
    onError: (err: any) => {
      addToast({ type: 'error', title: err.response?.data?.message || 'Failed to approve payment' });
    }
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => paymentsApi.reject(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ type: 'success', title: 'Payment rejected' });
    }
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const base64 = await fileToBase64(file, 1200, 1200, 0.85);
        setReceiptBase64(base64);
        triggerHaptic('light');
      } catch (err) {
        addToast({ type: 'error', title: 'Failed to process image' });
      }
    }
  };

  const handleUploadReceiptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadReceiptModal || !receiptBase64) {
      addToast({ type: 'error', title: 'Please select a receipt image' });
      return;
    }

    try {
      setIsUploading(true);
      await paymentsApi.uploadReceipt(uploadReceiptModal.id, receiptBase64);
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ type: 'success', title: 'Payment receipt uploaded! Organizers will review and confirm.' });
      setUploadReceiptModal(null);
      setReceiptBase64('');
      triggerHaptic('success');
    } catch (err: any) {
      addToast({ type: 'error', title: err.response?.data?.message || 'Failed to upload receipt' });
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tournamentId || !formData.teamId) {
      addToast({ type: 'error', title: 'Tournament and Team are required' });
      return;
    }
    addMutation.mutate(formData);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    triggerHaptic('light');
    addToast({ type: 'success', title: `Copied ${key} to clipboard!` });
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const pendingPayments = useMemo(() => payments.filter((p: any) => p.status === 'PENDING'), [payments]);
  const paidPayments = useMemo(() => payments.filter((p: any) => p.status === 'PAID'), [payments]);
  const totalPendingAmount = useMemo(() => pendingPayments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0), [pendingPayments]);

  const filteredPayments = useMemo(() => {
    if (filterStatus === 'ALL') return payments;
    return payments.filter((p: any) => p.status === filterStatus);
  }, [payments, filterStatus]);

  const columns = [
    { key: 'team', header: 'Team', render: (item: any) => item.team?.name || 'Unknown Team' },
    { key: 'tournament', header: 'Tournament', render: (item: any) => item.tournament?.name || 'Unknown Tournament' },
    { key: 'amount', header: 'Amount', render: (item: any) => `PKR ${item.amount?.toLocaleString()}` },
    { key: 'method', header: 'Method', render: (item: any) => item.method?.replace('_', ' ') || 'CASH' },
    {
      key: 'status',
      header: 'Status',
      render: (item: any) => (
        <Badge variant={item.status === 'PAID' ? 'success' : item.status === 'PENDING' ? 'warning' : 'danger'}>
          {item.status === 'PENDING' ? (item.receipt ? 'PROOF SUBMITTED' : 'UNPAID') : item.status}
        </Badge>
      )
    },
    { 
      key: 'createdAt', 
      header: 'Date',
      render: (item: any) => new Date(item.createdAt).toLocaleDateString()
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (item: any) => (
        <div className="flex gap-2 justify-end">
          {item.receipt && (
            <Button 
              variant="outline" 
              size="sm" 
              className="p-1.5 h-auto text-xs flex items-center gap-1" 
              onClick={() => setViewReceiptUrl(item.receipt)} 
              title="View Receipt"
            >
              <Receipt size={13} /> View
            </Button>
          )}

          {!isAdmin && item.status === 'PENDING' && (
            <Button 
              variant="accent" 
              size="sm" 
              className="p-1.5 h-auto text-xs flex items-center gap-1 font-bold shadow-xs" 
              onClick={() => setUploadReceiptModal({ id: item.id, tournamentName: item.tournament?.name, amount: item.amount })}
            >
              <Upload size={13} /> {item.receipt ? 'Update Receipt' : 'Upload Receipt'}
            </Button>
          )}

          {isAdmin && item.status === 'PENDING' && (
            <>
              <Button 
                variant="accent" 
                size="sm" 
                className="p-1.5 h-auto font-bold" 
                onClick={() => approveMutation.mutate(item.id)} 
                title="Approve Payment & Confirm Squad"
              >
                <Check size={14} />
              </Button>
              <Button 
                variant="danger" 
                size="sm" 
                className="p-1.5 h-auto" 
                onClick={() => rejectMutation.mutate(item.id)} 
                title="Reject"
              >
                <X size={14} />
              </Button>
            </>
          )}
        </div>
      )
    }
  ];

  return (
    <PullToRefresh className="space-y-6 sm:space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5">
            <CreditCard className="text-accent" size={28} /> 
            {isAdmin ? 'Payments & Ledger' : 'My Tournament Payments'}
          </h1>
          <p className="text-text-secondary mt-1 text-xs sm:text-sm">
            {isAdmin 
              ? 'Track tournament entry fees, verify receipts, and manage club ledger.'
              : 'Review pending tournament fees, pay-later deadlines, and upload payment receipts.'}
          </p>
        </div>

        {isAdmin && (
          <Button 
            variant="accent" 
            className="w-full sm:w-auto flex items-center justify-center gap-2 font-bold shadow-xs" 
            onClick={() => {
              if (tournaments.length > 0) setFormData(prev => ({ ...prev, tournamentId: tournaments[0].id }));
              if (teams.length > 0) setFormData(prev => ({ ...prev, teamId: teams[0].id }));
              setIsRecordModalOpen(true);
            }}
          >
            <Plus size={16} /> Record Payment
          </Button>
        )}
      </div>

      {/* Mobile App User / Player Dues Card Highlight */}
      {!isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 border-border bg-surface flex items-center justify-between shadow-md">
            <div>
              <span className="text-xs text-text-secondary font-medium block">Total Pending Dues</span>
              <span className="text-2xl font-black text-warning mt-1 block">
                PKR {totalPendingAmount.toLocaleString()}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-warning/15 border border-warning/30 flex items-center justify-center text-warning">
              <Clock size={22} />
            </div>
          </Card>

          <Card className="p-5 border-border bg-surface flex items-center justify-between shadow-md">
            <div>
              <span className="text-xs text-text-secondary font-medium block">Pending Registrations</span>
              <span className="text-2xl font-black text-text-primary mt-1 block">
                {pendingPayments.length} {pendingPayments.length === 1 ? 'Tournament' : 'Tournaments'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-accent/15 border border-accent/30 flex items-center justify-center text-accent">
              <Trophy size={22} />
            </div>
          </Card>

          <Card className="p-5 border-border bg-surface flex items-center justify-between shadow-md">
            <div>
              <span className="text-xs text-text-secondary font-medium block">Confirmed Entries</span>
              <span className="text-2xl font-black text-success mt-1 block">
                {paidPayments.length} Paid
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-success/15 border border-success/30 flex items-center justify-center text-success">
              <CheckCircle2 size={22} />
            </div>
          </Card>
        </div>
      )}

      {/* Pending Dues Cards List for Mobile App Players */}
      {!isAdmin && pendingPayments.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-text-primary flex items-center gap-2">
              <Clock size={18} className="text-warning" /> Action Required: Pending Payments
            </h2>
            <span className="text-xs font-mono text-warning font-bold">
              {pendingPayments.length} pending
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingPayments.map((p: any) => {
              const start = p.tournament?.startDate ? new Date(p.tournament.startDate) : null;
              const cutoff = start ? new Date(start.getTime() - 2 * 24 * 60 * 60 * 1000) : null;

              return (
                <Card key={p.id} className="p-5 border-border bg-surface flex flex-col justify-between hover:border-accent/40 transition-all shadow-md">
                  <div className="space-y-3">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <h3 className="text-base font-bold text-text-primary">{p.tournament?.name || 'Tournament'}</h3>
                        <p className="text-xs text-text-secondary mt-0.5">Team: <strong className="text-text-primary">{p.team?.name}</strong></p>
                      </div>
                      <Badge variant={p.receipt ? 'info' : 'warning'} className="text-xs font-bold">
                        {p.receipt ? 'PROOF SUBMITTED' : 'UNPAID'}
                      </Badge>
                    </div>

                    <div className="p-3 rounded-xl bg-background border border-border/80 flex items-center justify-between">
                      <span className="text-xs text-text-secondary">Amount Payable</span>
                      <span className="text-lg font-black text-accent font-mono">PKR {p.amount?.toLocaleString()}</span>
                    </div>

                    {cutoff && (
                      <div className="text-[11px] text-text-secondary flex items-start gap-1.5">
                        <AlertCircle size={13} className="text-warning shrink-0 mt-0.5" />
                        <span>Payment Cutoff: <strong className="text-text-primary">{cutoff.toLocaleDateString()}</strong> (2 days prior to tournament start).</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-3 border-t border-border flex justify-between items-center gap-2">
                    {p.receipt ? (
                      <Button variant="outline" size="sm" onClick={() => setViewReceiptUrl(p.receipt)} className="text-xs flex items-center gap-1">
                        <Receipt size={13} /> View Receipt
                      </Button>
                    ) : (
                      <span className="text-[11px] text-text-secondary">No receipt uploaded yet</span>
                    )}

                    <Button 
                      variant="accent" 
                      size="sm" 
                      onClick={() => setUploadReceiptModal({ id: p.id, tournamentName: p.tournament?.name, amount: p.amount })}
                      className="font-bold text-xs flex items-center gap-1.5 shadow-xs"
                    >
                      <Upload size={14} /> {p.receipt ? 'Change Receipt' : 'Upload Receipt'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Official Payment Accounts Instructions Card (Visible to Players) */}
      {!isAdmin && (
        <Card className="p-5 sm:p-6 border-border bg-surface/80 backdrop-blur-sm space-y-4 shadow-lg">
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-accent" />
            <h3 className="text-base font-bold text-text-primary">Official SquadUp Payment Accounts</h3>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* Bank Details Card */}
            <div className="p-4 rounded-xl bg-background border border-border space-y-3">
              <div className="flex items-center gap-2 font-bold text-text-primary">
                <Building2 size={16} className="text-accent" /> Meezan Bank Ltd
              </div>
              <div className="space-y-2 text-text-secondary font-mono">
                <div>
                  <span className="text-[10px] uppercase text-text-secondary block">Account Title</span>
                  <span className="font-bold text-text-primary text-xs">SquadUp Tournament Systems</span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface border border-border/60">
                  <div>
                    <span className="text-[10px] uppercase text-text-secondary block">Account Number</span>
                    <span className="font-bold text-accent text-xs">02910108920192</span>
                  </div>
                  <button 
                    onClick={() => copyToClipboard('02910108920192', 'Account Number')}
                    className="p-1.5 rounded-md hover:bg-background text-text-secondary hover:text-accent transition-colors"
                    title="Copy Account Number"
                  >
                    {copiedKey === 'Account Number' ? <CheckCheck size={14} className="text-accent" /> : <Copy size={14} />}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface border border-border/60">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase text-text-secondary block">IBAN</span>
                    <span className="font-bold text-text-primary text-[11px] truncate block">PK45MEZN0002910108920192</span>
                  </div>
                  <button 
                    onClick={() => copyToClipboard('PK45MEZN0002910108920192', 'IBAN')}
                    className="p-1.5 rounded-md hover:bg-background text-text-secondary hover:text-accent transition-colors shrink-0"
                    title="Copy IBAN"
                  >
                    {copiedKey === 'IBAN' ? <CheckCheck size={14} className="text-accent" /> : <Copy size={14} />}
                  </button>
                </div>
              </div>
            </div>

            {/* Mobile Wallets Card */}
            <div className="p-4 rounded-xl bg-background border border-border space-y-3">
              <div className="flex items-center gap-2 font-bold text-text-primary">
                <Smartphone size={16} className="text-accent" /> JazzCash &amp; EasyPaisa
              </div>
              <div className="space-y-2 text-text-secondary font-mono">
                <div>
                  <span className="text-[10px] uppercase text-text-secondary block">Account Title</span>
                  <span className="font-bold text-text-primary text-xs">SquadUp Pakistan</span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface border border-border/60">
                  <div>
                    <span className="text-[10px] uppercase text-text-secondary block">JazzCash Number</span>
                    <span className="font-bold text-accent text-xs">03001234567</span>
                  </div>
                  <button 
                    onClick={() => copyToClipboard('03001234567', 'JazzCash Number')}
                    className="p-1.5 rounded-md hover:bg-background text-text-secondary hover:text-accent transition-colors"
                    title="Copy JazzCash"
                  >
                    {copiedKey === 'JazzCash Number' ? <CheckCheck size={14} className="text-accent" /> : <Copy size={14} />}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface border border-border/60">
                  <div>
                    <span className="text-[10px] uppercase text-text-secondary block">EasyPaisa Number</span>
                    <span className="font-bold text-accent text-xs">03337654321</span>
                  </div>
                  <button 
                    onClick={() => copyToClipboard('03337654321', 'EasyPaisa Number')}
                    className="p-1.5 rounded-md hover:bg-background text-text-secondary hover:text-accent transition-colors"
                    title="Copy EasyPaisa"
                  >
                    {copiedKey === 'EasyPaisa Number' ? <CheckCheck size={14} className="text-accent" /> : <Copy size={14} />}
                  </button>
                </div>
                <p className="text-[10px] text-text-secondary mt-1">💡 Note: Please write your team name in the payment description.</p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Main Transactions Table */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
          <h2 className="text-base sm:text-lg font-bold text-text-primary flex items-center gap-2">
            <Receipt size={18} className="text-accent" /> 
            {isAdmin ? 'All Payment Records' : 'Payment History'}
          </h2>

          {/* Filter Pills */}
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {['ALL', 'PENDING', 'PAID', 'REJECTED'].map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                  filterStatus === st 
                    ? 'bg-accent text-background border-accent' 
                    : 'bg-surface border-border text-text-secondary hover:text-text-primary'
                }`}
              >
                {st === 'ALL' ? 'All' : st}
              </button>
            ))}
          </div>
        </div>

        <Card className="p-4 sm:p-6 border-border bg-surface shadow-md">
          {isLoading ? (
            <div className="text-center py-8 text-text-secondary text-sm">Loading transactions...</div>
          ) : filteredPayments.length === 0 ? (
            <div className="text-center py-8 text-text-secondary text-sm">No payment records found.</div>
          ) : (
            <Table
              columns={columns}
              data={filteredPayments}
              keyExtractor={(item: any) => item.id}
              emptyMessage="No payment transactions recorded yet."
            />
          )}
        </Card>
      </div>

      {/* Modal: Upload Receipt for Players */}
      <Modal 
        isOpen={!!uploadReceiptModal} 
        onClose={() => {
          setUploadReceiptModal(null);
          setReceiptBase64('');
        }} 
        title="Upload Payment Proof"
      >
        <form onSubmit={handleUploadReceiptSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-background border border-border text-xs text-text-secondary">
            <p>Tournament: <strong className="text-text-primary">{uploadReceiptModal?.tournamentName}</strong></p>
            <p className="mt-1">Fee Amount: <strong className="text-accent font-mono text-sm">PKR {uploadReceiptModal?.amount?.toLocaleString()}</strong></p>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-text-primary">Payment Receipt / Screenshot *</label>
            <div className="relative border-2 border-dashed border-border hover:border-accent transition-colors rounded-xl p-6 flex flex-col items-center justify-center bg-background group cursor-pointer overflow-hidden">
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleImageUpload} 
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" 
                required={!receiptBase64}
              />
              
              {receiptBase64 ? (
                <div className="relative w-full aspect-video max-h-56">
                  <img src={receiptBase64} alt="Receipt Preview" className="w-full h-full object-contain rounded-lg" />
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-lg">
                    <p className="text-white text-xs font-medium flex items-center gap-1.5"><Upload size={14}/> Change Image</p>
                  </div>
                </div>
              ) : (
                <div className="text-center space-y-1.5 pointer-events-none">
                  <div className="w-10 h-10 rounded-full bg-surface flex items-center justify-center mx-auto text-text-secondary group-hover:text-accent transition-colors">
                    <Upload size={20} />
                  </div>
                  <p className="text-xs font-semibold text-text-primary">Click or drop receipt screenshot</p>
                  <p className="text-[10px] text-text-secondary">Bank transfer, JazzCash, or EasyPaisa proof</p>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3 justify-end pt-3 border-t border-border">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={() => {
                setUploadReceiptModal(null);
                setReceiptBase64('');
              }}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              variant="accent" 
              disabled={isUploading || !receiptBase64}
              className="font-bold shadow-xs"
            >
              {isUploading ? 'Uploading...' : 'Submit Proof'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Record Manual Payment (Admin) */}
      <Modal isOpen={isRecordModalOpen} onClose={() => setIsRecordModalOpen(false)} title="Record Manual Payment">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Tournament"
            value={formData.tournamentId}
            onChange={(val) => setFormData({...formData, tournamentId: val})}
            options={tournaments.map((t: any) => ({ value: t.id, label: t.name }))}
          />
          <Select
            label="Team"
            value={formData.teamId}
            onChange={(val) => setFormData({...formData, teamId: val})}
            options={teams.map((t: any) => ({ value: t.id, label: t.name }))}
          />
          <Input 
            label="Amount (PKR)" 
            type="number" 
            value={formData.amount} 
            onChange={(e) => setFormData({...formData, amount: e.target.value as any})} 
            required 
          />
          <Select
            label="Payment Method"
            value={formData.method}
            onChange={(val) => setFormData({...formData, method: val as PaymentMethod})}
            options={[
              { value: PaymentMethod.CASH, label: 'Cash On-Site' },
              { value: PaymentMethod.BANK_TRANSFER, label: 'Bank Transfer' },
              { value: PaymentMethod.JAZZCASH, label: 'JazzCash' },
              { value: PaymentMethod.EASYPAISA, label: 'EasyPaisa' },
            ]}
          />
          <div className="flex gap-3 justify-end mt-6 pt-3 border-t border-border">
            <Button type="button" variant="ghost" onClick={() => setIsRecordModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={addMutation.isPending}>Record</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: View Receipt Image */}
      <Modal isOpen={!!viewReceiptUrl} onClose={() => setViewReceiptUrl(null)} title="Payment Receipt Proof">
        <div className="flex justify-center items-center p-2">
          {viewReceiptUrl && (
            <img 
              src={viewReceiptUrl} 
              alt="Receipt" 
              className="max-w-full max-h-[70vh] object-contain rounded-xl border border-border shadow-xl" 
            />
          )}
        </div>
      </Modal>
    </PullToRefresh>
  );
}
