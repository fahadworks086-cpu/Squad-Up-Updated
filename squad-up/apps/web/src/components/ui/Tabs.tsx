import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface Tab {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

interface TabsProps {
  tabs: Tab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div className={cn('flex items-center gap-1 border-b border-border', className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'relative flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-all duration-200',
            activeTab === tab.id
              ? 'text-accent'
              : 'text-text-secondary hover:text-text-primary',
          )}
        >
          {tab.icon}
          {tab.label}
          {tab.badge !== undefined && tab.badge > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[10px] font-semibold bg-accent/20 text-accent rounded-full">
              {tab.badge}
            </span>
          )}
          {activeTab === tab.id && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent rounded-full" />
          )}
        </button>
      ))}
    </div>
  );
};

// Simple tab panels
interface TabPanelProps {
  children: React.ReactNode;
  active: boolean;
  className?: string;
}

export const TabPanel: React.FC<TabPanelProps> = ({ children, active, className }) => {
  if (!active) return null;
  return <div className={cn('animate-fade-in', className)}>{children}</div>;
};
