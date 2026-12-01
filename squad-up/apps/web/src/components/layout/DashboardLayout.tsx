import React, { useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import BottomNav from './BottomNav';
import PullToRefresh from '../common/PullToRefresh';

export default function DashboardLayout() {
  const mainRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isInboxPage = location.pathname.startsWith('/inbox') || location.pathname.startsWith('/chat');
  const isMobileChatActive = isInboxPage && Boolean(searchParams.get('conversationId'));

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />
        <main 
          ref={mainRef}
          className={
            isMobileChatActive
              ? "flex-1 overflow-hidden p-0 sm:p-4 md:p-6 md:pb-6 flex flex-col min-h-0 text-text-primary"
              : isInboxPage
              ? "flex-1 overflow-hidden p-0 sm:p-4 md:p-6 pb-20 md:pb-6 flex flex-col min-h-0 text-text-primary"
              : "flex-1 overflow-y-auto overflow-x-hidden w-full max-w-full min-w-0 px-3 py-3 sm:px-6 sm:py-6 lg:px-8 pb-24 md:pb-8 text-text-primary overscroll-contain box-border"
          }
        >
          {isInboxPage ? (
            <Outlet />
          ) : (
            <PullToRefresh scrollRef={mainRef}>
              <Outlet />
            </PullToRefresh>
          )}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

