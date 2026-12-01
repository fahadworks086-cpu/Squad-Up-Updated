import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { 
  Home,
  LayoutDashboard, 
  Users, 
  Trophy, 
  Shield, 
  UserCircle, 
  Calendar, 
  MapPin, 
  Award, 
  CreditCard, 
  BarChart3, 
  Settings,
  Zap,
  ChevronLeft,
  ChevronRight,
  LogOut,
  X,
  MessageSquare
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { chatApi } from '../../services/api';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar, mobileMenuOpen, setMobileMenuOpen } = useUIStore();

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

  const navItems = [
    { name: 'Home', path: '/', icon: Home, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER', 'REFEREE'] },
    { name: 'Admin Hub', path: '/dashboard', icon: LayoutDashboard, roles: ['SUPER_ADMIN', 'ADMIN'] },
    { name: 'Messages', path: '/inbox', icon: MessageSquare, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER', 'REFEREE'], badge: unreadMessagesCount },
    { name: 'Clubs', path: '/clubs', icon: Users, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER', 'REFEREE'] },
    { name: 'Quick Match', path: '/quick-match', icon: Zap, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER', 'REFEREE'] },
    { name: 'Tournaments', path: '/tournaments', icon: Trophy, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER'] },
    { name: 'Teams', path: '/teams', icon: Shield, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER'] },
    { name: 'Players', path: '/players', icon: UserCircle, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER'] },
    { name: 'Fixtures', path: '/fixtures', icon: Calendar, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER', 'REFEREE'] },
    { name: 'Venues', path: '/venues', icon: MapPin, roles: ['SUPER_ADMIN', 'ADMIN'] },
    { name: 'Referees', path: '/referees', icon: Award, roles: ['SUPER_ADMIN', 'ADMIN'] },
    { name: 'Payments', path: '/payments', icon: CreditCard, roles: ['SUPER_ADMIN', 'ADMIN', 'CAPTAIN', 'PLAYER'] },
    { name: 'Analytics', path: '/analytics', icon: BarChart3, roles: ['SUPER_ADMIN', 'ADMIN'] },
    { name: 'Settings', path: '/settings', icon: Settings, roles: ['SUPER_ADMIN', 'ADMIN'] },
  ].filter(item => user && item.roles.includes(user.role));

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Drawer Overlay Backdrop */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden transition-opacity duration-300"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop Persistent / Mobile Drawer) */}
      <aside 
        className={`
          fixed md:static inset-y-0 left-0 z-50
          bg-surface border-r border-border text-text-primary flex flex-col justify-between
          transition-all duration-300 ease-in-out
          pt-safe pb-safe
          ${mobileMenuOpen ? 'translate-x-0 w-72 shadow-2xl' : '-translate-x-full md:translate-x-0'}
          ${sidebarCollapsed ? 'md:w-20' : 'md:w-64'}
        `}
      >
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Header */}
          <div className="h-16 flex items-center justify-between px-6 border-b border-border/50">
            <span className="text-xl font-bold text-accent tracking-tight flex items-center gap-2">
              <Shield className="w-6 h-6 text-accent fill-accent/20" />
              {(!sidebarCollapsed || mobileMenuOpen) && <span>SquadUp</span>}
            </span>

            {/* Desktop Collapse Toggle */}
            <button 
              onClick={toggleSidebar} 
              className="hidden md:flex p-1.5 rounded-lg bg-background hover:bg-border text-text-secondary hover:text-text-primary transition-colors ml-auto"
              aria-label="Toggle Sidebar"
            >
              {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>

            {/* Mobile Close Button */}
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 rounded-lg bg-background hover:bg-border text-text-secondary hover:text-text-primary transition-colors ml-auto"
              aria-label="Close Navigation"
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-1 overscroll-contain">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={handleLinkClick}
                  className={({ isActive }) => 
                    `flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive 
                        ? 'bg-accent/10 text-accent border border-accent/20 font-semibold shadow-sm' 
                        : 'text-text-secondary hover:text-text-primary hover:bg-[#21262D]'
                    }`
                  }
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <Icon size={20} strokeWidth={2.2} className="flex-shrink-0" />
                    {(!sidebarCollapsed || mobileMenuOpen) && <span className="truncate">{item.name}</span>}
                  </div>
                  {Boolean(item.badge && item.badge > 0) && (!sidebarCollapsed || mobileMenuOpen) && (
                    <span className="px-1.5 py-0.5 rounded-full bg-accent text-background text-[10px] font-black">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="p-4 border-t border-border space-y-3">
          {(!sidebarCollapsed || mobileMenuOpen) && (
            <Link 
              to="/profile"
              onClick={handleLinkClick}
              className="flex items-center gap-3 bg-background hover:bg-surface-elevated rounded-xl p-3 border border-border/50 hover:border-accent/40 transition-all cursor-pointer group"
              title="View Profile"
            >
              <div className="w-10 h-10 rounded-full bg-accent/15 border-2 border-accent/30 flex items-center justify-center font-extrabold text-accent text-sm flex-shrink-0 group-hover:scale-105 group-hover:shadow-[0_0_10px_rgba(0,255,102,0.4)] transition-all overflow-hidden">
                {user?.photo ? (
                  <img src={user.photo} alt={user.name || 'Player'} className="w-full h-full object-cover rounded-full" />
                ) : (
                  <span>{user?.name?.split(' ').map(n => n[0]).join('').substring(0,2).toUpperCase() || 'SQ'}</span>
                )}
              </div>
              <div className="overflow-hidden flex-1 min-w-0">
                <p className="text-sm font-bold text-text-primary group-hover:text-accent transition-colors truncate">{user?.name || 'Player'}</p>
                <p className="text-xs text-text-secondary truncate">{user?.email || 'player@squadup.pk'}</p>
              </div>
            </Link>
          )}
          
          <button 
            onClick={() => {
              setMobileMenuOpen(false);
              logout();
            }}
            className="w-full flex items-center gap-4 px-3.5 py-2.5 rounded-xl text-sm font-bold text-danger hover:bg-danger/10 transition-colors"
          >
            <LogOut size={20} className="flex-shrink-0" />
            {(!sidebarCollapsed || mobileMenuOpen) && <span>Logout</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
