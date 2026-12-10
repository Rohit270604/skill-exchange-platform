import React, { useState } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import BrandLogo from '../BrandLogo';
import Avatar from '../Avatar';

export default function AdminLayout({ children, title, subtitle }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      to: '/admin/dashboard',
      label: 'Dashboard',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
    },
    {
      to: '/admin/users',
      label: 'Users Management',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      to: '/admin/skills',
      label: 'Skill Catalog',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
      ),
    },
    {
      to: '/admin/reports',
      label: 'Reports & Analytics',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
  ];

  const renderSidebarBody = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full">
        {/* Brand Header */}
        <div className={`h-16 flex items-center border-b border-gray-200/80 px-4 ${isCompact ? 'justify-center' : 'justify-between'}`}>
          <Link to="/admin/dashboard" onClick={() => setMobileMenuOpen(false)} className="min-w-0">
            <BrandLogo compact={isCompact} subtitle="Admin Console" />
          </Link>
          {!isMobile && !isCompact && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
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
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100"
              aria-label="Close Menu"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {!isMobile && isCompact && (
          <div className="px-3 pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="p-2 rounded-xl text-gray-500 hover:text-peach-700 hover:bg-peach-50 border border-gray-200/70 bg-white/80 transition-colors"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        )}

        {/* Nav Links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {!isCompact && (
            <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Administration
            </div>
          )}
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              title={isCompact ? item.label : undefined}
              className={({ isActive }) =>
                `group flex items-center min-h-[44px] ${
                  isCompact ? 'justify-center px-2.5' : 'px-3.5 space-x-3'
                } py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-peach-100 text-peach-900 border border-peach-200/80 shadow-2xs font-semibold'
                    : 'text-gray-600 hover:bg-white hover:text-gray-900 border border-transparent'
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

          <div className="pt-4 mt-4 border-t border-gray-200/70 space-y-1">
            {!isCompact && (
              <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400">
                User App
              </div>
            )}
            <Link
              to="/dashboard"
              title={isCompact ? 'Return to User App' : undefined}
              className={`flex items-center ${
                isCompact ? 'justify-center px-2.5' : 'px-3.5 space-x-3'
              } py-2 text-sm font-medium text-gray-600 hover:bg-white hover:text-peach-700 rounded-xl transition-colors`}
            >
              <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              {!isCompact && <span className="truncate">Return to User App</span>}
            </Link>
            <Link
              to="/profile"
              title={isCompact ? 'My Profile' : undefined}
              className={`flex items-center ${
                isCompact ? 'justify-center px-2.5' : 'px-3.5 space-x-3'
              } py-2 text-sm font-medium text-gray-600 hover:bg-white hover:text-peach-700 rounded-xl transition-colors`}
            >
              <svg className="w-5 h-5 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              {!isCompact && <span className="truncate">My Profile</span>}
            </Link>
          </div>
        </nav>

        {/* Bottom Identity & Sign Out */}
        <div className="p-3 border-t border-gray-200/80 bg-white/60 space-y-2.5">
          <div className={`flex items-center ${isCompact ? 'justify-center' : 'space-x-3'} p-2`}>
            <Avatar
              src={user?.profile?.profile_photo_url}
              name={user?.name || 'Admin'}
              size="sm"
              className="ring-2 ring-peach-100"
            />
            {!isCompact && (
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-1.5">
                  <span className="text-sm font-semibold text-gray-900 truncate">{user?.name}</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-peach-100 text-peach-800 border border-peach-200">
                    ADMIN
                  </span>
                </div>
                <div className="text-xs text-gray-500 truncate mt-0.5">{user?.email}</div>
              </div>
            )}
          </div>

          <button
            onClick={handleLogout}
            title={isCompact ? 'Sign Out' : undefined}
            className={`w-full min-h-[44px] flex items-center justify-center ${
              isCompact ? 'px-2' : 'space-x-2 px-3'
            } py-2 text-xs sm:text-sm font-semibold text-gray-700 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 rounded-xl transition-colors`}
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
    <div className="min-h-screen flex flex-col md:flex-row relative z-10">
      {/* Mobile Top Bar */}
      <div className="md:hidden glass-nav border-b border-gray-200/80 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-2.5 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-gray-600 hover:text-gray-900 rounded-xl hover:bg-gray-100 shrink-0"
            aria-label="Toggle Menu"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          <BrandLogo subtitle="Admin" />
        </div>

        <Link
          to="/dashboard"
          className="text-xs font-semibold text-peach-700 bg-peach-50 px-3 py-1.5 rounded-xl border border-peach-200 hover:bg-peach-100 transition-colors"
        >
          User App &rarr;
        </Link>
      </div>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-gray-900/35 z-40 backdrop-blur-xs"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <aside
        className={`md:hidden fixed top-0 left-0 z-50 h-screen w-72 max-w-[85vw] bg-white/95 backdrop-blur-md border-r border-gray-200 shadow-2xl transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {renderSidebarBody(true)}
      </aside>

      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col sticky top-0 h-screen glass-nav border-r border-gray-200/80 transition-all duration-200 ease-out flex-shrink-0 z-30 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="glass-nav border-b border-gray-200/70 px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sticky top-0 z-20">
          <div>
            <div className="flex items-center space-x-2 text-xs text-gray-500 mb-0.5">
              <Link to="/admin/dashboard" className="hover:text-peach-600 transition-colors font-medium">
                Admin
              </Link>
              <span>/</span>
              <span className="text-gray-900 font-semibold capitalize">
                {location.pathname.replace('/admin/', '') || 'Dashboard'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-gray-900 tracking-tight">{title}</h1>
            {subtitle && <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex items-center space-x-3 self-start sm:self-auto">
            <Link
              to="/dashboard"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-semibold text-peach-800 bg-peach-50 hover:bg-peach-100 rounded-xl border border-peach-200 transition-colors shadow-2xs"
            >
              <span>Switch to User View</span>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
