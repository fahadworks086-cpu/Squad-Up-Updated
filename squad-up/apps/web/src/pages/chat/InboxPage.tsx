import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatApi, playersApi } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { triggerHaptic } from '../../lib/native';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import {
  MessageSquare,
  Send,
  Search,
  ArrowLeft,
  Check,
  CheckCheck,
  Zap,
  Phone,
  Mail,
  User,
  Shield,
  Clock,
  Sparkles,
  Trophy,
  CheckCircle2,
  X,
  Plus,
  Trash2,
  Edit3,
  Copy,
  LogOut,
  MoreVertical,
  MoreHorizontal,
  Eye,
  CheckCircle
} from 'lucide-react';

const QUICK_FUTSAL_PROMPTS = [
  '⚽ Up for a 5v5 futsal match this week?',
  '🧤 Are you available to play as GK?',
  '🏆 Would you be interested in joining our tournament squad?',
  '🔥 Great game today! Let’s play again soon.',
];

function formatMessageTime(dateStr: string) {
  try {
    const d = new Date(dateStr);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatRelativeTime(dateStr: string) {
  try {
    const now = new Date();
    const d = new Date(dateStr);
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function isMessageEdited(msg: any) {
  if (!msg.metadata) return false;
  try {
    const meta = typeof msg.metadata === 'string' ? JSON.parse(msg.metadata) : msg.metadata;
    return Boolean(meta?.isEdited);
  } catch {
    return false;
  }
}

export default function InboxPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuthStore();
  const { addToast } = useUIStore();

  const conversationIdFromUrl = searchParams.get('conversationId');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(conversationIdFromUrl);
  const [messageInput, setMessageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [newChatSearch, setNewChatSearch] = useState('');

  // Modals for Long Press Actions
  const [selectedMessageForAction, setSelectedMessageForAction] = useState<any | null>(null);
  const [isEditMessageModalOpen, setIsEditMessageModalOpen] = useState(false);
  const [editingMessageText, setEditingMessageText] = useState('');

  const [selectedConvoForAction, setSelectedConvoForAction] = useState<any | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Sync state if URL param changes
  useEffect(() => {
    if (conversationIdFromUrl) {
      setActiveConversationId(conversationIdFromUrl);
    }
  }, [conversationIdFromUrl]);

  // ----------------------------------------------------
  // 1. Fetch User Conversations (Inbox List)
  // ----------------------------------------------------
  const {
    data: conversationsResponse,
    isLoading: isLoadingConversations,
    refetch: refetchConversations,
  } = useQuery({
    queryKey: ['chat-conversations'],
    queryFn: async () => {
      const res = await chatApi.getConversations();
      return res.data || [];
    },
    refetchInterval: 5000, // Background poll every 5s
  });

  const [chatTypeFilter, setChatTypeFilter] = useState<'all' | 'direct' | 'clubs'>('all');

  const conversations: any[] = Array.isArray(conversationsResponse) ? conversationsResponse : [];

  // Filter conversations by search and type
  const filteredConversations = useMemo(() => {
    return conversations.filter((c) => {
      if (chatTypeFilter === 'clubs' && !c.isGroup && c.type !== 'CLUB_GROUP') return false;
      if (chatTypeFilter === 'direct' && (c.isGroup || c.type === 'CLUB_GROUP')) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.title?.toLowerCase().includes(q) ||
        c.otherParticipant?.name?.toLowerCase().includes(q) ||
        c.otherParticipant?.teamName?.toLowerCase().includes(q) ||
        c.lastMessageText?.toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, chatTypeFilter]);

  // ----------------------------------------------------
  // 2. Fetch Active Conversation Messages
  // ----------------------------------------------------
  const {
    data: activeConversationData,
    isLoading: isLoadingMessages,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ['chat-messages', activeConversationId],
    queryFn: async () => {
      if (!activeConversationId) return null;
      const res = await chatApi.getConversation(activeConversationId);
      return res.data;
    },
    enabled: !!activeConversationId,
    refetchInterval: 3000, // Poll active chat every 3s
  });

  // ----------------------------------------------------
  // 3. Fetch All Players for New Chat Modal
  // ----------------------------------------------------
  const { data: playersList } = useQuery({
    queryKey: ['players-list-chat'],
    queryFn: async () => {
      const res = await playersApi.getAll();
      return res.data || [];
    },
    enabled: isNewChatModalOpen,
  });

  const availablePlayers = useMemo(() => {
    const list: any[] = Array.isArray(playersList) ? playersList : [];
    return list.filter((p) => {
      if (p.id === currentUser?.id) return false;
      if (!newChatSearch.trim()) return true;
      const q = newChatSearch.toLowerCase();
      return (
        p.name?.toLowerCase().includes(q) ||
        p.city?.toLowerCase().includes(q) ||
        p.team?.name?.toLowerCase().includes(q)
      );
    });
  }, [playersList, currentUser, newChatSearch]);

  // ----------------------------------------------------
  // 4. Send Message Mutation
  // ----------------------------------------------------
  const sendMessageMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!activeConversationId || !text.trim()) return;
      return chatApi.sendMessage(activeConversationId, { content: text.trim() });
    },
    onSuccess: () => {
      setMessageInput('');
      queryClient.invalidateQueries({ queryKey: ['chat-messages', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['chat-unread-count'] });
      triggerHaptic('light');
    },
  });

  // ----------------------------------------------------
  // 5. Edit Message Mutation
  // ----------------------------------------------------
  const editMessageMutation = useMutation({
    mutationFn: async ({ messageId, content }: { messageId: string; content: string }) => {
      return chatApi.editMessage(messageId, { content: content.trim() });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      setIsEditMessageModalOpen(false);
      setSelectedMessageForAction(null);
      setEditingMessageText('');
      addToast({ type: 'success', title: 'Message updated' });
      triggerHaptic('light');
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to edit message' });
    },
  });

  // ----------------------------------------------------
  // 6. Delete / Unsend Message Mutation
  // ----------------------------------------------------
  const deleteMessageMutation = useMutation({
    mutationFn: async (messageId: string) => {
      return chatApi.deleteMessage(messageId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', activeConversationId] });
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      setSelectedMessageForAction(null);
      addToast({ type: 'success', title: 'Message unsent' });
      triggerHaptic('medium');
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to unsend message' });
    },
  });

  // ----------------------------------------------------
  // 7. Delete Conversation Mutation
  // ----------------------------------------------------
  const deleteConversationMutation = useMutation({
    mutationFn: async (convoId: string) => {
      return chatApi.deleteConversation(convoId);
    },
    onSuccess: (_, deletedConvoId) => {
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['chat-unread-count'] });
      if (activeConversationId === deletedConvoId) {
        setActiveConversationId(null);
        setSearchParams({});
      }
      setSelectedConvoForAction(null);
      addToast({ type: 'success', title: 'Conversation deleted' });
      triggerHaptic('medium');
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to delete conversation' });
    },
  });

  // ----------------------------------------------------
  // 8. Leave Group Chat Mutation
  // ----------------------------------------------------
  const leaveGroupChatMutation = useMutation({
    mutationFn: async (convoId: string) => {
      return chatApi.leaveGroupChat(convoId);
    },
    onSuccess: (_, leftConvoId) => {
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['clubs'] });
      queryClient.invalidateQueries({ queryKey: ['chat-unread-count'] });
      if (activeConversationId === leftConvoId) {
        setActiveConversationId(null);
        setSearchParams({});
      }
      setSelectedConvoForAction(null);
      addToast({ type: 'success', title: 'Left club group chat' });
      triggerHaptic('light');
    },
    onError: () => {
      addToast({ type: 'error', title: 'Failed to leave group chat' });
    },
  });

  // Scroll to bottom when messages update
  useEffect(() => {
    if (activeConversationData?.messages?.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeConversationData?.messages]);

  const handleSelectConversation = (id: string) => {
    triggerHaptic('light');
    setActiveConversationId(id);
    setSearchParams({ conversationId: id });
  };

  const handleBackToList = () => {
    triggerHaptic('light');
    setActiveConversationId(null);
    setSearchParams({});
  };

  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!messageInput.trim() || sendMessageMutation.isPending) return;
    sendMessageMutation.mutate(messageInput);
  };

  const handleStartNewChat = async (targetPlayerId: string) => {
    triggerHaptic('medium');
    try {
      const res = await chatApi.getOrCreateDirect(targetPlayerId);
      const convoId = res.data?.conversation?.id;
      if (convoId) {
        setIsNewChatModalOpen(false);
        setActiveConversationId(convoId);
        setSearchParams({ conversationId: convoId });
        refetchConversations();
      }
    } catch (err) {
      console.error('Failed to start chat:', err);
    }
  };

  const handleCopyMessageText = (content: string) => {
    try {
      navigator.clipboard.writeText(content);
      triggerHaptic('light');
      addToast({ type: 'info', title: '📋 Message copied to clipboard' });
      setSelectedMessageForAction(null);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleOpenEditModal = (msg: any) => {
    setSelectedMessageForAction(null);
    setEditingMessageText(msg.content);
    setIsEditMessageModalOpen(true);
    // Keep reference in state
    setSelectedMessageForAction(msg);
  };

  const isCurrentGroup = activeConversationData?.conversation?.isGroup || activeConversationData?.conversation?.type === 'CLUB_GROUP';
  const currentOtherParticipant = activeConversationData?.otherParticipant;

  // Custom long press event hook / helper
  const createLongPressHandlers = (onLongPress: () => void, onClick?: () => void) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let isLongPress = false;
    let startX = 0;
    let startY = 0;

    const start = (e: React.TouchEvent | React.MouseEvent) => {
      isLongPress = false;
      if ('touches' in e && e.touches.length > 0) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      } else if ('clientX' in e) {
        startX = e.clientX;
        startY = e.clientY;
      }

      timer = setTimeout(() => {
        isLongPress = true;
        triggerHaptic('medium');
        onLongPress();
      }, 420);
    };

    const clear = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };

    const move = (e: React.TouchEvent | React.MouseEvent) => {
      if (!timer) return;
      let curX = 0;
      let curY = 0;
      if ('touches' in e && e.touches.length > 0) {
        curX = e.touches[0].clientX;
        curY = e.touches[0].clientY;
      } else if ('clientX' in e) {
        curX = e.clientX;
        curY = e.clientY;
      }
      if (Math.abs(curX - startX) > 10 || Math.abs(curY - startY) > 10) {
        clear();
      }
    };

    const handleClick = (e: React.MouseEvent) => {
      if (isLongPress) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (onClick) onClick();
    };

    return {
      onTouchStart: start,
      onTouchEnd: clear,
      onTouchMove: move,
      onMouseDown: start,
      onMouseUp: clear,
      onMouseLeave: clear,
      onClick: handleClick,
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
        clear();
        onLongPress();
      },
    };
  };

  return (
    <div className="w-full max-w-7xl mx-auto h-full flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Container Card */}
      <div className="flex-1 w-full bg-surface border border-border sm:rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row min-h-0">
        {/* ========================================================================= */}
        {/* LEFT COLUMN: CONVERSATIONS LIST (Visible on Desktop OR when no active chat on Mobile) */}
        {/* ========================================================================= */}
        <div
          className={`w-full md:w-80 lg:w-96 flex-shrink-0 border-r border-border/80 flex flex-col bg-surface/90 min-h-0 h-full ${
            activeConversationId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* List Header */}
          <div className="p-3 sm:p-4 border-b border-border/60 flex items-center justify-between gap-2 flex-shrink-0">
            <div className="flex items-center gap-2">
              <MessageSquare size={18} className="text-accent" />
              <h2 className="font-black text-sm sm:text-base text-text-primary">Inbox & Live Chats</h2>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                triggerHaptic('light');
                setIsNewChatModalOpen(true);
              }}
              className="h-8 px-2.5 text-xs flex items-center gap-1 border-accent/40 text-accent hover:bg-accent/10"
            >
              <Plus size={14} />
              <span>New DM</span>
            </Button>
          </div>

          {/* Chat Category Filter Tabs */}
          <div className="px-3 pt-2.5 pb-1 flex gap-1 border-b border-border/40 flex-shrink-0">
            <button
              onClick={() => setChatTypeFilter('all')}
              className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition-all ${
                chatTypeFilter === 'all'
                  ? 'bg-accent/20 text-accent border border-accent/40'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setChatTypeFilter('clubs')}
              className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 ${
                chatTypeFilter === 'clubs'
                  ? 'bg-accent/20 text-accent border border-accent/40'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Shield size={11} />
              <span>Clubs</span>
            </button>
            <button
              onClick={() => setChatTypeFilter('direct')}
              className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition-all ${
                chatTypeFilter === 'direct'
                  ? 'bg-accent/20 text-accent border border-accent/40'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Direct DMs
            </button>
          </div>

          {/* Search Box */}
          <div className="p-2.5 sm:p-3 border-b border-border/40 flex-shrink-0">
            <div className="relative w-full">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chats & clubs (tap & hold card for options)..."
                className="w-full bg-background border border-border/70 rounded-xl pl-8 pr-7 py-1.5 text-xs text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary p-0.5"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Conversations Scrollable Stream */}
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar divide-y divide-border/30 overscroll-contain">
            {isLoadingConversations ? (
              <div className="p-8 text-center text-xs text-text-secondary">
                <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-border mx-auto flex items-center justify-center text-text-secondary">
                  <MessageSquare size={22} className="opacity-40" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-text-primary">No Messages Yet</h4>
                  <p className="text-[11px] text-text-secondary mt-0.5">
                    Browse clubs to join live group chats or discover player passports on Home to DM!
                  </p>
                </div>
                <div className="flex gap-2 justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('/clubs')}
                    className="text-xs font-bold border-accent/40 text-accent"
                  >
                    Explore Clubs
                  </Button>
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => navigate('/')}
                    className="text-xs font-bold"
                  >
                    Players
                  </Button>
                </div>
              </div>
            ) : (
              filteredConversations.map((convo) => {
                const isSelected = convo.id === activeConversationId;
                const isClubGroup = convo.isGroup || convo.type === 'CLUB_GROUP';
                const other = convo.otherParticipant;
                const hasUnread = convo.unreadCount > 0;

                const cardHandlers = createLongPressHandlers(
                  () => {
                    setSelectedConvoForAction(convo);
                  },
                  () => {
                    handleSelectConversation(convo.id);
                  }
                );

                return (
                  <div
                    key={convo.id}
                    {...cardHandlers}
                    className={`p-3 sm:p-3.5 flex items-center gap-3 cursor-pointer transition-colors relative select-none group ${
                      isSelected
                        ? 'bg-accent/10 border-l-4 border-l-accent'
                        : 'hover:bg-surface-elevated/70 active:bg-surface-elevated'
                    }`}
                  >
                    {/* Avatar with position/badge */}
                    <div className="relative flex-shrink-0">
                      {isClubGroup ? (
                        <div className="w-11 h-11 rounded-2xl bg-surface-elevated border border-accent/40 flex items-center justify-center text-xl shadow-xs">
                          {other?.photo?.startsWith('http') ? (
                            <img src={other.photo} alt={other.name} className="w-full h-full object-cover rounded-2xl" />
                          ) : (
                            <span>{other?.photo || '🏆'}</span>
                          )}
                        </div>
                      ) : other?.photo ? (
                        <img
                          src={other.photo}
                          alt={other.name}
                          className="w-11 h-11 rounded-xl object-cover border border-accent/40"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-surface-elevated border border-accent/30 flex items-center justify-center text-accent font-extrabold text-xs">
                          {other?.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}
                        </div>
                      )}

                      <span className="absolute -bottom-1 -right-1 px-1 py-0.2 rounded bg-black/80 border border-border text-[8px] font-mono font-bold text-accent">
                        {isClubGroup ? 'CLUB' : (other?.position || 'PIV')}
                      </span>
                    </div>

                    {/* Content preview */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <div className="flex items-center gap-1 min-w-0">
                          <h4 className={`text-xs truncate ${hasUnread ? 'font-black text-white' : 'font-bold text-text-primary'}`}>
                            {convo.title || other?.name}
                          </h4>
                          {isClubGroup ? (
                            <Shield size={10} className="text-accent flex-shrink-0" />
                          ) : other?.isVerified && (
                            <CheckCircle2 size={10} className="text-accent flex-shrink-0" />
                          )}
                        </div>
                        <span className="text-[9px] font-mono text-text-secondary flex-shrink-0">
                          {formatRelativeTime(convo.lastMessageAt)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-1">
                        <p className={`text-[11px] truncate ${hasUnread ? 'font-bold text-text-primary' : 'text-text-secondary'}`}>
                          {convo.lastMessageText || 'Started a conversation'}
                        </p>
                        {hasUnread && (
                          <span className="flex-shrink-0 w-4 h-4 rounded-full bg-accent text-background text-[9px] font-black flex items-center justify-center">
                            {convo.unreadCount}
                          </span>
                        )}
                      </div>

                      <div className="text-[9px] text-accent/80 font-mono truncate mt-0.5 flex items-center justify-between">
                        <span>{isClubGroup ? `👥 ${convo.memberCount || 'Club'} members` : other?.teamName}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic('light');
                            setSelectedConvoForAction(convo);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-background text-text-secondary hover:text-text-primary transition-opacity"
                          title="Chat Options"
                        >
                          <MoreVertical size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT COLUMN: ACTIVE CHAT CONVERSATION WINDOW */}
        {/* ========================================================================= */}
        <div
          className={`flex-1 flex flex-col bg-background/60 min-w-0 min-h-0 h-full ${
            !activeConversationId ? 'hidden md:flex' : 'flex'
          }`}
        >
          {activeConversationId ? (
            <>
              {/* Chat Window Header */}
              <div className="p-3 sm:p-3.5 border-b border-border/80 bg-surface/95 backdrop-blur-md flex items-center justify-between gap-2 flex-shrink-0 z-10 sticky top-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Mobile Back Button */}
                  <button
                    onClick={handleBackToList}
                    className="md:hidden p-1.5 -ml-1 rounded-xl bg-background hover:bg-border text-text-secondary hover:text-text-primary transition-colors flex-shrink-0"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={16} />
                  </button>

                  {/* Avatar (Club Crest vs Partner Avatar) */}
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-surface-elevated border border-accent/40 flex items-center justify-center text-accent font-extrabold text-xs flex-shrink-0 overflow-hidden text-base">
                    {isCurrentGroup ? (
                      currentOtherParticipant?.photo?.startsWith('http') ? (
                        <img src={currentOtherParticipant.photo} alt={currentOtherParticipant.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{currentOtherParticipant?.photo || '🏆'}</span>
                      )
                    ) : currentOtherParticipant?.photo ? (
                      <img
                        src={currentOtherParticipant.photo}
                        alt={currentOtherParticipant.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{currentOtherParticipant?.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <h3 className="text-xs sm:text-sm font-black text-text-primary truncate">
                        {isCurrentGroup ? (activeConversationData?.conversation?.title || currentOtherParticipant?.name) : (currentOtherParticipant?.name || 'SquadUp Player')}
                      </h3>
                      {isCurrentGroup ? (
                        <Shield size={12} className="text-accent flex-shrink-0" />
                      ) : currentOtherParticipant?.isVerified && (
                        <CheckCircle2 size={11} className="text-accent flex-shrink-0" />
                      )}
                    </div>
                    <p className="text-[10px] text-accent font-mono truncate">
                      {isCurrentGroup 
                        ? `👑 Club Live Chat • ${activeConversationData?.conversation?.participantsCount || 'Club'} Members • ${currentOtherParticipant?.city || 'Active'}`
                        : `${currentOtherParticipant?.position || 'PIV'} • ${currentOtherParticipant?.teamName || 'Free Agent'} • ${currentOtherParticipant?.city || 'Lahore'}`
                      }
                    </p>
                  </div>
                </div>

                {/* Header Action Shortcuts */}
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {isCurrentGroup ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/clubs')}
                      className="h-7 px-2 text-[10px] sm:text-xs font-bold border-border/80 text-text-secondary hover:text-text-primary flex items-center gap-1"
                    >
                      <Shield size={11} />
                      <span>Clubs Hub</span>
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate('/')}
                      className="h-7 px-2 text-[10px] sm:text-xs font-bold border-border/80 text-text-secondary hover:text-text-primary"
                    >
                      <span>Passports</span>
                    </Button>
                  )}

                  {/* Conversation options shortcut button */}
                  <button
                    onClick={() => {
                      triggerHaptic('light');
                      const activeConvoSummary = conversations.find((c) => c.id === activeConversationId) || {
                        id: activeConversationId,
                        isGroup: isCurrentGroup,
                        type: activeConversationData?.conversation?.type,
                        title: activeConversationData?.conversation?.title || currentOtherParticipant?.name,
                        otherParticipant: currentOtherParticipant,
                      };
                      setSelectedConvoForAction(activeConvoSummary);
                    }}
                    className="p-1.5 rounded-lg hover:bg-surface-elevated text-text-secondary hover:text-text-primary transition-colors"
                    title="Chat Options"
                  >
                    <MoreVertical size={16} />
                  </button>
                </div>
              </div>

              {/* Chat Messages Stream */}
              <div className="flex-1 min-h-0 p-3 sm:p-4 overflow-y-auto space-y-3 overscroll-contain">
                {isLoadingMessages ? (
                  <div className="text-center py-12 text-xs text-text-secondary">
                    <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    Loading messages...
                  </div>
                ) : activeConversationData?.messages?.length === 0 ? (
                  <div className="text-center py-16 space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-surface border border-accent/30 mx-auto flex items-center justify-center text-accent">
                      <Sparkles size={20} />
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-text-primary">
                      {isCurrentGroup ? 'Club Group Chat' : `Direct Message with ${currentOtherParticipant?.name}`}
                    </h4>
                    <p className="text-[11px] text-text-secondary max-w-xs mx-auto">
                      {isCurrentGroup 
                        ? 'Coordinate match times, squad tactics, and discuss upcoming tournaments with your club mates.'
                        : 'Send a message to coordinate matches, squad lineups, or connect directly.'}
                    </p>
                  </div>
                ) : (
                  activeConversationData?.messages?.map((msg: any) => {
                    const isMe = msg.senderId === currentUser?.id;
                    const isEdited = isMessageEdited(msg);

                    const messageBubbleHandlers = createLongPressHandlers(
                      () => {
                        setSelectedMessageForAction(msg);
                      },
                      () => {
                        // Regular click: could toggle message options or do nothing
                      }
                    );

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-full group`}
                      >
                        {/* Group Chat Sender Label */}
                        {isCurrentGroup && !isMe && msg.sender && (
                          <div className="flex items-center gap-1.5 mb-1 px-1">
                            <span className="text-[10px] font-bold text-accent">
                              {msg.sender.name}
                            </span>
                            {msg.sender.position && (
                              <span className="text-[8px] font-mono px-1 py-0.2 rounded bg-black/60 border border-border text-text-secondary">
                                {msg.sender.position}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="relative flex items-center gap-1 max-w-full">
                          {/* Left Menu Button for desktop hover / quick click */}
                          {isMe && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setSelectedMessageForAction(msg);
                              }}
                              className="opacity-0 group-hover:opacity-100 p-1 text-text-secondary hover:text-text-primary transition-opacity"
                              title="Message options"
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          )}

                          <div
                            {...messageBubbleHandlers}
                            className={`max-w-[85%] sm:max-w-[70%] rounded-2xl p-2.5 sm:p-3 text-xs shadow-md break-words select-none cursor-pointer transition-transform active:scale-[0.98] ${
                              isMe
                                ? 'bg-gradient-to-br from-accent to-[#00DC58] text-background font-medium rounded-br-xs'
                                : 'bg-surface-elevated border border-border/80 text-text-primary rounded-bl-xs'
                            }`}
                          >
                            <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>

                            <div
                              className={`flex items-center justify-end gap-1.5 mt-1 text-[9px] font-mono ${
                                isMe ? 'text-background/80' : 'text-text-secondary'
                              }`}
                            >
                              {isEdited && (
                                <span className="italic opacity-80">(edited)</span>
                              )}
                              <span>{formatMessageTime(msg.createdAt)}</span>
                              {isMe && (
                                <span>
                                  {msg.isRead ? (
                                    <CheckCheck size={12} className="stroke-[2.5]" />
                                  ) : (
                                    <Check size={12} />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Right Menu Button for other's messages */}
                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setSelectedMessageForAction(msg);
                              }}
                              className="opacity-0 group-hover:opacity-100 p-1 text-text-secondary hover:text-text-primary transition-opacity"
                              title="Message options"
                            >
                              <MoreHorizontal size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Futsal Quick Prompt Chips */}
              <div className="px-3 pt-1.5 pb-1 flex gap-1.5 overflow-x-auto no-scrollbar border-t border-border/40 bg-surface/50 flex-shrink-0">
                {(isCurrentGroup 
                  ? ['⚽ Match this week at 8 PM?', '🧤 Who is playing in goal?', '📋 Confirming squad lineup', '🏆 Tournament registration open!']
                  : QUICK_FUTSAL_PROMPTS
                ).map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      triggerHaptic('light');
                      setMessageInput(prompt);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-background hover:bg-surface-elevated border border-border/70 text-[10px] text-text-secondary hover:text-text-primary whitespace-nowrap active:scale-95 transition-all flex-shrink-0"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Message Input Form */}
              <form
                onSubmit={handleSendMessage}
                className="p-2.5 sm:p-3 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))] sm:pb-3 bg-surface/95 backdrop-blur-md border-t border-border/80 flex items-center gap-2 flex-shrink-0 z-10 sticky bottom-0"
              >
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder={isCurrentGroup ? `Message ${activeConversationData?.conversation?.title || 'club members'}... (Hold message to edit/unsend)` : `Message ${currentOtherParticipant?.name || 'player'}... (Hold message to edit/unsend)`}
                  className="flex-1 bg-background border border-border/80 rounded-xl px-3.5 py-2 text-xs text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
                />

                <Button
                  type="submit"
                  variant="accent"
                  size="sm"
                  disabled={!messageInput.trim() || sendMessageMutation.isPending}
                  className="h-9 px-3.5 rounded-xl font-bold flex items-center gap-1.5 shadow-sm active:scale-95 flex-shrink-0"
                >
                  <Send size={13} />
                  <span className="hidden sm:inline">Send</span>
                </Button>
              </form>
            </>
          ) : (
            /* No Conversation Selected State on Desktop */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-surface border border-accent/30 flex items-center justify-center text-accent shadow-lg shadow-accent/10">
                <MessageSquare size={30} />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-text-primary">
                  Select a Conversation or Club Chat
                </h3>
                <p className="text-xs text-text-secondary max-w-sm mx-auto mt-1">
                  Tap & hold any conversation card to clear messages or leave a club group chat. Long tap any message to edit or unsend.
                </p>
              </div>
              <div className="flex gap-2 justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate('/clubs')}
                  className="text-xs font-bold border-accent/50 text-accent hover:bg-accent/10"
                >
                  <Shield size={14} className="mr-1" />
                  Explore Clubs
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => setIsNewChatModalOpen(true)}
                  className="text-xs font-bold"
                >
                  <Plus size={14} className="mr-1" />
                  New Direct DM
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. NEW DIRECT MESSAGE MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isNewChatModalOpen}
        onClose={() => setIsNewChatModalOpen(false)}
        title="💬 Start a New Direct Message"
        size="md"
      >
        <div className="space-y-3 pt-1">
          {/* Search Player */}
          <div className="relative w-full">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-secondary" />
            <input
              type="text"
              value={newChatSearch}
              onChange={(e) => setNewChatSearch(e.target.value)}
              placeholder="Search athlete by name, city, team..."
              className="w-full bg-background border border-border/80 rounded-xl pl-8 pr-3 py-2 text-xs text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
            />
          </div>

          {/* Players List */}
          <div className="max-h-72 overflow-y-auto no-scrollbar divide-y divide-border/40">
            {availablePlayers.length === 0 ? (
              <div className="text-center py-8 text-xs text-text-secondary">
                No players match your search.
              </div>
            ) : (
              availablePlayers.map((player) => (
                <div
                  key={player.id}
                  onClick={() => handleStartNewChat(player.id)}
                  className="p-2.5 flex items-center justify-between hover:bg-surface-elevated rounded-xl cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface border border-accent/40 flex items-center justify-center text-accent font-black text-xs flex-shrink-0 overflow-hidden">
                      {player.photo ? (
                        <img src={player.photo} alt={player.name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{player.name?.split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <h4 className="text-xs font-bold text-text-primary truncate group-hover:text-accent transition-colors">
                          {player.name}
                        </h4>
                        {player.isVerified && (
                          <CheckCircle2 size={10} className="text-accent flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-[10px] text-text-secondary truncate">
                        {player.position || 'PIV'} • {player.team?.name || 'Free Agent'} • {player.city || 'Lahore'}
                      </p>
                    </div>
                  </div>

                  <span className="text-[10px] font-bold text-accent px-2 py-1 rounded-lg bg-accent/10 border border-accent/30 group-hover:bg-accent group-hover:text-background transition-colors">
                    DM 💬
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* ========================================================================= */}
      {/* 6. MESSAGE ACTIONS MODAL (Triggered on Long Tap / Click on Message) */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(selectedMessageForAction)}
        onClose={() => setSelectedMessageForAction(null)}
        title="💬 Message Options"
        size="sm"
      >
        {selectedMessageForAction && (
          <div className="space-y-4 pt-1">
            {/* Message Preview Quote */}
            <div className="p-3 rounded-xl bg-background/80 border border-border/80 text-xs text-text-primary">
              <p className="italic text-text-secondary text-[11px] mb-1">
                Sent by {selectedMessageForAction.sender?.name || (selectedMessageForAction.senderId === currentUser?.id ? 'You' : 'Player')} • {formatMessageTime(selectedMessageForAction.createdAt)}
              </p>
              <p className="whitespace-pre-wrap font-medium">{selectedMessageForAction.content}</p>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              {/* Copy Message Text */}
              <button
                type="button"
                onClick={() => handleCopyMessageText(selectedMessageForAction.content)}
                className="w-full p-2.5 rounded-xl bg-surface-elevated hover:bg-background border border-border/70 flex items-center gap-3 text-xs font-bold text-text-primary hover:text-accent transition-colors"
              >
                <Copy size={16} className="text-accent flex-shrink-0" />
                <span>Copy Message Text</span>
              </button>

              {/* Edit Message (Only for own messages) */}
              {selectedMessageForAction.senderId === currentUser?.id && (
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(selectedMessageForAction)}
                  className="w-full p-2.5 rounded-xl bg-surface-elevated hover:bg-background border border-border/70 flex items-center gap-3 text-xs font-bold text-text-primary hover:text-accent transition-colors"
                >
                  <Edit3 size={16} className="text-accent flex-shrink-0" />
                  <span>Edit Message</span>
                </button>
              )}

              {/* Delete / Unsend Message (Only for own messages) */}
              {selectedMessageForAction.senderId === currentUser?.id && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Are you sure you want to unsend this message?')) {
                      deleteMessageMutation.mutate(selectedMessageForAction.id);
                    }
                  }}
                  disabled={deleteMessageMutation.isPending}
                  className="w-full p-2.5 rounded-xl bg-danger/10 hover:bg-danger/20 border border-danger/30 flex items-center gap-3 text-xs font-bold text-danger transition-colors"
                >
                  <Trash2 size={16} className="flex-shrink-0" />
                  <span>{deleteMessageMutation.isPending ? 'Deleting...' : 'Unsend / Delete Message'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ========================================================================= */}
      {/* 7. EDIT MESSAGE MODAL */}
      {/* ========================================================================= */}
      <Modal
        isOpen={isEditMessageModalOpen}
        onClose={() => {
          setIsEditMessageModalOpen(false);
          setSelectedMessageForAction(null);
        }}
        title="✏️ Edit Message"
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editingMessageText.trim() || !selectedMessageForAction) return;
            editMessageMutation.mutate({
              messageId: selectedMessageForAction.id,
              content: editingMessageText,
            });
          }}
          className="space-y-4 pt-1"
        >
          <div>
            <label className="block text-xs font-bold text-text-secondary mb-1.5">Updated Message Content</label>
            <textarea
              rows={4}
              value={editingMessageText}
              onChange={(e) => setEditingMessageText(e.target.value)}
              placeholder="Type your updated message..."
              className="w-full bg-background border border-border rounded-xl p-3 text-xs sm:text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:border-accent"
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setIsEditMessageModalOpen(false);
                setSelectedMessageForAction(null);
              }}
              className="h-9 px-4 text-xs font-bold"
            >
              Cancel
            </Button>

            <Button
              type="submit"
              variant="accent"
              size="sm"
              disabled={!editingMessageText.trim() || editMessageMutation.isPending}
              className="h-9 px-4 text-xs font-bold shadow-sm"
            >
              {editMessageMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ========================================================================= */}
      {/* 8. CONVERSATION CARD ACTIONS MODAL (Triggered on Long Tap on Inbox Card) */}
      {/* ========================================================================= */}
      <Modal
        isOpen={Boolean(selectedConvoForAction)}
        onClose={() => setSelectedConvoForAction(null)}
        title="⚙️ Chat & Club Options"
        size="sm"
      >
        {selectedConvoForAction && (
          <div className="space-y-4 pt-1">
            {/* Header / Info */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-background/80 border border-border/80">
              <div className="w-10 h-10 rounded-xl bg-surface-elevated border border-accent/30 flex items-center justify-center text-accent font-extrabold text-sm flex-shrink-0">
                {selectedConvoForAction.isGroup || selectedConvoForAction.type === 'CLUB_GROUP' ? '🏆' : '💬'}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-black text-text-primary truncate">
                  {selectedConvoForAction.title || selectedConvoForAction.otherParticipant?.name}
                </h4>
                <p className="text-[10px] text-text-secondary truncate">
                  {selectedConvoForAction.isGroup || selectedConvoForAction.type === 'CLUB_GROUP'
                    ? `Official Club Live Chat`
                    : `Direct Message`}
                </p>
              </div>
            </div>

            {/* Actions List */}
            <div className="space-y-2">
              {/* Open Chat */}
              <button
                type="button"
                onClick={() => {
                  handleSelectConversation(selectedConvoForAction.id);
                  setSelectedConvoForAction(null);
                }}
                className="w-full p-2.5 rounded-xl bg-surface-elevated hover:bg-background border border-border/70 flex items-center gap-3 text-xs font-bold text-text-primary hover:text-accent transition-colors"
              >
                <Eye size={16} className="text-accent flex-shrink-0" />
                <span>Open Conversation</span>
              </button>

              {/* Mark as Read */}
              {selectedConvoForAction.unreadCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await chatApi.markAsRead(selectedConvoForAction.id);
                    queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
                    queryClient.invalidateQueries({ queryKey: ['chat-unread-count'] });
                    setSelectedConvoForAction(null);
                    addToast({ type: 'success', title: 'Marked as read' });
                  }}
                  className="w-full p-2.5 rounded-xl bg-surface-elevated hover:bg-background border border-border/70 flex items-center gap-3 text-xs font-bold text-text-primary hover:text-accent transition-colors"
                >
                  <CheckCircle size={16} className="text-accent flex-shrink-0" />
                  <span>Mark as Read</span>
                </button>
              )}

              {/* Leave Club Group Chat (for Club Groups) */}
              {(selectedConvoForAction.isGroup || selectedConvoForAction.type === 'CLUB_GROUP' || selectedConvoForAction.communityId) && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Are you sure you want to leave ${selectedConvoForAction.title || 'this club group chat'}?`)) {
                      leaveGroupChatMutation.mutate(selectedConvoForAction.id);
                    }
                  }}
                  disabled={leaveGroupChatMutation.isPending}
                  className="w-full p-2.5 rounded-xl bg-danger/10 hover:bg-danger/20 border border-danger/30 flex items-center gap-3 text-xs font-bold text-danger transition-colors"
                >
                  <LogOut size={16} className="flex-shrink-0" />
                  <span>{leaveGroupChatMutation.isPending ? 'Leaving...' : 'Leave Club & Group Chat'}</span>
                </button>
              )}

              {/* Delete Conversation / Clear Thread */}
              <button
                type="button"
                onClick={() => {
                  if (confirm('Are you sure you want to delete this conversation and clear messages?')) {
                    deleteConversationMutation.mutate(selectedConvoForAction.id);
                  }
                }}
                disabled={deleteConversationMutation.isPending}
                className="w-full p-2.5 rounded-xl bg-danger/10 hover:bg-danger/20 border border-danger/30 flex items-center gap-3 text-xs font-bold text-danger transition-colors"
              >
                <Trash2 size={16} className="flex-shrink-0" />
                <span>{deleteConversationMutation.isPending ? 'Deleting...' : 'Delete Conversation'}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
