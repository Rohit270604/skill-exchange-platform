import React, { useState } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';
import Avatar from './Avatar';

const ROUTE_META = [
  { match: (p) => p === '/dashboard', title: 'Dashboard', subtitle: 'Discover skill matches and manage your learning activity' },
  { match: (p) => p === '/connections', title: 'Connections', subtitle: 'Manage requests and connect with your exchange partners' },
  { match: (p) => p === '/sessions', title: 'Learning Sessions', subtitle: 'Schedule and join 1-on-1 live Jitsi video sessions' },
  { match: (p) => p === '/profile/edit', title: 'Edit Profile', subtitle: 'Update your details, experience level, and learning goals' },
  { match: (p) => p === '/profile', title: 'My Profile', subtitle: 'Manage your personal bio and known or wanted skills' },
  { match: (p) => p.startsWith('/users/'), title: 'Member Profile', subtitle: 'Explore member skills and connect for peer exchange' },
];

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate('/login');
  };

  const activeMeta = ROUTE_META.find((r) => r.match(location.pathname)) || {
    title: 'Skill Exchange',
    subtitle: 'Peer-to-peer knowledge sharing',
  };

  const navLinks = [
    {
      to: '/dashboard',
      id: 'nav-dashboard-link',
      label: 'Dashboard',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      to: '/connections',
      id: 'nav-connections-link',
      label: 'Connections',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      to: '/sessions',
      id: 'nav-sessions-link',
      label: 'Learning Sessions',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      to: '/profile',
      id: 'nav-my-profile-link',
      label: 'My Profile',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
  ];

  const renderSidebarContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Top brand + collapse button */}
        <div className={`h-16 flex items-center border-b border-gray-200/70 px-4 ${isCompact ? 'justify-center' : 'justify-between'}`}>
          <Link
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="focus:outline-none rounded-xl min-w-0"
          >
            <BrandLogo compact={isCompact} />
          </Link>

          {!isMobile && !isCompact && (
            <button
              type="button"
              onClick={toggleCollapse}
              className="p-1.5 rounded-lg text-gray-400 hover:text-peach-700 hover:bg-peach-50 transition-colors"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          )}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-500 hover:text-gray-800 hover:bg-gray-100"
              aria-label="Close navigation drawer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Expand button when collapsed on desktop */}
        {!isMobile && isCompact && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={toggleCollapse}
              className="p-2 rounded-xl text-gray-500 hover:text-peach-700 hover:bg-peach-50 border border-gray-200/70 bg-white/70 transition-colors"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        )}

        {/* Primary navigation */}
        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto" aria-label="Primary Sidebar">
          {!isCompact && (
            <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Workspace
            </div>
          )}

          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              id={item.id}
              end={item.to === '/profile'}
              onClick={() => setMobileOpen(false)}
              title={isCompact ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center min-h-[44px] ${
                    isCompact ? 'justify-center px-2.5' : 'px-3.5 space-x-3'
                  } py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-peach-100 text-peach-800 border border-peach-200/80 shadow-2xs font-semibold'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-white/90 border border-transparent'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={isActive ? 'text-peach-600' : 'text-gray-400 group-hover:text-peach-600 transition-colors'}>
                    {item.icon}
                  </span>
                  {!isCompact && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <div className="pt-4 mt-4 border-t border-gray-200/70">
              {!isCompact && (
                <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                  Administration
                </div>
              )}
              <NavLink
                to="/admin/dashboard"
                id="nav-admin-link"
                onClick={() => setMobileOpen(false)}
                title={isCompact ? 'Admin Console' : undefined}
                className="group flex items-center px-3.5 py-2.5 rounded-xl text-sm font-semibold text-peach-800 bg-peach-50/90 hover:bg-peach-100 border border-peach-200/80 transition-all space-x-3"
              >
                <svg className="w-5 h-5 text-peach-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                {!isCompact && <span className="truncate">Admin Console</span>}
              </NavLink>
            </div>
          )}
        </nav>

        {/* Bottom User Info & Sign Out */}
        <div className="p-3 border-t border-gray-200/70 bg-white/60 space-y-2.5">
          <Link
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className={`flex items-center ${isCompact ? 'justify-center' : 'space-x-3'} p-2 rounded-xl hover:bg-white transition-colors`}
            title={isCompact ? `${user?.name} (${user?.email})` : undefined}
          >
            <Avatar
              src={user?.profile?.profile_photo_url}
              name={user?.name}
              size="sm"
              className="ring-2 ring-peach-100 shadow-xs"
            />
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-gray-900 truncate leading-tight">
                  {user?.name || 'Member'}
                </div>
                <div className="text-xs text-gray-500 truncate mt-0.5">{user?.email}</div>
              </div>
            )}
          </Link>

          <button
            type="button"
            id="navbar-logout-btn"
            onClick={handleLogout}
            title={isCompact ? 'Sign Out' : undefined}
            className={`w-full min-h-[44px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-center space-x-2 px-3'
            } py-2 text-xs sm:text-sm font-semibold text-gray-700 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 rounded-xl transition-all`}
          >
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {!isCompact && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex relative z-10">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen glass-nav border-r border-gray-200/80 transition-all duration-200 ease-out flex-shrink-0 z-30 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-gray-900/35 backdrop-blur-xs z-40 animate-fade-in"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Navigation Drawer */}
      <aside
        className={`md:hidden fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white/95 backdrop-blur-md border-r border-gray-200 shadow-2xl transform transition-transform duration-200 ease-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarContent(true)}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Header */}
        <header className="glass-nav border-b border-gray-200/70 sticky top-0 z-20">
          <div className="h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center space-x-3 min-w-0">
              <button
                type="button"
                id="mobile-menu-toggle"
                onClick={() => setMobileOpen(true)}
                className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100/80 transition-colors"
                aria-label="Open navigation menu"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-display font-bold text-gray-900 tracking-tight truncate">
                  {activeMeta.title}
                </h2>
                <p className="hidden sm:block text-xs text-gray-500 truncate">
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2.5 flex-shrink-0">
              <Link
                to="/profile/edit"
                className="hidden sm:inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-700 hover:text-peach-700 bg-white/90 hover:bg-peach-50 border border-gray-200/80 hover:border-peach-200 shadow-2xs transition-all"
              >
                <svg className="w-3.5 h-3.5 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
                <span>Edit Profile</span>
              </Link>
              <Link
                to="/profile"
                className="md:hidden"
                aria-label="My Profile"
              >
                <Avatar src={user?.profile?.profile_photo_url} name={user?.name} size="sm" />
              </Link>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 flex flex-col min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
