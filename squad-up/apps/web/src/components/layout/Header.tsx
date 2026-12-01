import React from 'react';
import { Bell, Search, Menu, MessageSquare } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { Link } from 'react-router-dom';
import { triggerHaptic } from '../../lib/native';

export default function Header() {
  const { user } = useAuthStore();
  const { toggleMobileMenu, searchQuery, setSearchQuery } = useUIStore();

  const { data: unreadData } = useQuery({
    queryKey: ['chat-unread-count'],
    queryFn: async () => {
      const res = await chatApi.getUnreadCount();
      return res.data;
    },
    enabled: !!user,
    refetchInterval: 10000,
  });

  const unreadMessagesCount = unreadData?.unreadCount || 0;

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-30 pt-safe transition-all shadow-xs">
      <div className="h-14 sm:h-16 px-4 sm:px-6 md:px-8 flex items-center justify-between gap-3">
        {/* Left: Mobile Menu Toggle & Search Bar */}
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <button
            onClick={toggleMobileMenu}
            className="md:hidden p-2 -ml-1.5 rounded-xl hover:bg-background text-text-secondary hover:text-text-primary transition-colors flex-shrink-0"
            aria-label="Open Mobile Menu"
          >
            <Menu size={22} />
          </button>

          {/* Search Bar */}
          <div className="relative w-full max-w-[150px] xs:max-w-[180px] sm:max-w-[280px] md:max-w-[340px]">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-text-secondary pointer-events-none">
              <Search size={15} />
            </span>
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-background rounded-full py-1.5 sm:py-2 pl-8 sm:pl-9 pr-3 text-xs sm:text-sm text-text-primary placeholder-text-secondary focus:outline-none focus:ring-2 focus:ring-accent/50 transition-all border border-border/60"
            />
          </div>
        </div>

        {/* Right: Messages, Notifications & Profile */}
        <div className="flex items-center gap-1.5 sm:gap-3 md:gap-5 flex-shrink-0">
          {/* DM Quick Link */}
          <Link
            to="/inbox"
            onClick={() => triggerHaptic('light')}
            className="relative p-2 rounded-full hover:bg-background text-text-secondary hover:text-text-primary transition-colors"
            title="Messages & DMs"
          >
            <MessageSquare size={18} className="sm:w-5 sm:h-5" />
            {unreadMessagesCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-0.5 rounded-full bg-accent text-background text-[9px] font-black flex items-center justify-center border-2 border-surface">
                {unreadMessagesCount}
              </span>
            )}
          </Link>

          <button 
            className="relative p-2 rounded-full hover:bg-background text-text-secondary hover:text-text-primary transition-colors"
            aria-label="Notifications"
          >
            <Bell size={18} className="sm:w-5 sm:h-5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-danger rounded-full border-2 border-surface"></span>
          </button>

          <Link 
            to="/profile" 
            onClick={() => triggerHaptic('light')}
            className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-4 border-l border-border hover:opacity-90 transition-all group"
            title="View Profile"
          >
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-bold text-text-primary leading-tight truncate max-w-[120px] group-hover:text-accent transition-colors">
                {user?.name || 'Player Profile'}
              </span>
              <span className="text-[10px] sm:text-[11px] text-text-secondary capitalize tracking-wide">
                {user?.role ? user.role.toLowerCase().replace('_', ' ') : 'Player'}
              </span>
            </div>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-accent/15 border-2 border-accent/40 flex items-center justify-center text-accent font-extrabold text-xs sm:text-sm shadow-sm flex-shrink-0 group-hover:scale-105 group-hover:shadow-[0_0_12px_rgba(0,255,102,0.4)] transition-all overflow-hidden">
              {user?.photo ? (
                <img src={user.photo} alt={user.name || 'User'} className="w-full h-full object-cover rounded-full" />
              ) : (
                <span>{user?.name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'SQ'}</span>
              )}
            </div>
          </Link>
        </div>
      </div>
    </header>
  );
}
