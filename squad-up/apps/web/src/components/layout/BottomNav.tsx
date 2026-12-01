import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  Home,
  Trophy, 
  Zap,
  Calendar, 
  Shield, 
  Menu,
  UserCircle,
  MessageSquare
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { triggerHaptic } from '../../lib/native';

export default function BottomNav() {
  const { user } = useAuthStore();
  const { toggleMobileMenu, mobileMenuOpen } = useUIStore();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isMobileChatActive =
    (location.pathname.startsWith('/inbox') || location.pathname.startsWith('/chat')) &&
    Boolean(searchParams.get('conversationId'));

  const { data: unreadData } = useQuery({
    queryKey: ['chat-unread-count'],
    queryFn: async () => {
      const res = await chatApi.getUnreadCount();
      return res.data;
    },
    enabled: !!user,
    refetchInterval: 10000,
  });

  if (isMobileChatActive) {
    return null;
  }

  const unreadCount = unreadData?.unreadCount || 0;

  const items = [
    { name: 'Home', path: '/', icon: Home },
    { name: 'Messages', path: '/inbox', icon: MessageSquare, badge: unreadCount },
    { name: 'Quick Match', path: '/quick-match', icon: Zap },
    { name: 'Tournaments', path: '/tournaments', icon: Trophy },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-lg border-t border-border pb-safe">
      <div className="flex items-center justify-around h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              onClick={() => triggerHaptic('light')}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center flex-1 py-1.5 px-0.5 rounded-xl transition-all duration-200 relative ${
                  isActive
                    ? 'text-accent font-semibold scale-105'
                    : 'text-text-secondary hover:text-text-primary'
                }`
              }
            >
              <div className="relative">
                <Icon size={19} strokeWidth={2.2} />
                {Boolean(item.badge && item.badge > 0) && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-0.5 rounded-full bg-accent text-background text-[9px] font-black flex items-center justify-center shadow-xs">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-1 tracking-tight leading-none">{item.name}</span>
            </NavLink>
          );
        })}

        <button
          onClick={() => {
            triggerHaptic('medium');
            toggleMobileMenu();
          }}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 px-1 rounded-xl transition-all duration-200 ${
            mobileMenuOpen
              ? 'text-accent font-semibold scale-105'
              : 'text-text-secondary hover:text-text-primary'
          }`}
          aria-label="Open Navigation Menu"
        >
          <Menu size={20} strokeWidth={2.2} />
          <span className="text-[10px] mt-1 tracking-tight leading-none">More</span>
        </button>
      </div>
    </nav>
  );
}
