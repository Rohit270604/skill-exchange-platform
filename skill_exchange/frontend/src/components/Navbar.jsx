import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50 shadow-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          <Link to="/" onClick={closeMenu} className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-peach-500 text-white flex items-center justify-center font-bold text-base shadow-sm">
              S
            </div>
            <span className="text-lg font-bold text-gray-900 tracking-tight">
              Skill Exchange
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-3">
            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard"
                  id="nav-dashboard-link"
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:text-peach-600 hover:bg-peach-50 rounded-lg transition-colors"
                >
                  Dashboard
                </Link>
                <Link
                  to="/connections"
                  id="nav-connections-link"
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:text-peach-600 hover:bg-peach-50 rounded-lg transition-colors flex items-center space-x-1.5"
                >
                  <svg className="w-4 h-4 text-peach-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span>Connections</span>
                </Link>
                <Link
                  to="/sessions"
                  id="nav-sessions-link"
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:text-peach-600 hover:bg-peach-50 rounded-lg transition-colors flex items-center space-x-1.5"
                >
                  <svg className="w-4 h-4 text-peach-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  <span>Sessions</span>
                </Link>
                <Link
                  to="/profile"
                  id="nav-my-profile-link"
                  className="px-3 py-1.5 text-sm font-medium text-peach-700 hover:text-peach-800 bg-peach-50 hover:bg-peach-100 border border-peach-200 rounded-lg transition-colors flex items-center space-x-1.5"
                >
                  <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>My Profile</span>
                </Link>

                {user.role === 'admin' && (
                  <Link
                    to="/admin/dashboard"
                    id="nav-admin-link"
                    className="px-3 py-1.5 text-sm font-semibold text-purple-700 hover:text-purple-800 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg transition-colors flex items-center space-x-1.5"
                  >
                    <svg className="w-4 h-4 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    <span>Admin</span>
                  </Link>
                )}

                <div className="pl-2 border-l border-gray-200 text-right">
                  <div className="text-sm font-semibold text-gray-900 leading-tight">{user.name}</div>
                  <div className="text-xs text-gray-500">{user.email}</div>
                </div>

                <button
                  id="navbar-logout-btn"
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-sm font-medium text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-lg transition-colors"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 text-sm font-semibold rounded-lg bg-peach-500 text-white hover:bg-peach-600 transition-colors shadow-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Toggle Button */}
          <div className="flex md:hidden items-center space-x-2">
            <button
              type="button"
              id="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none"
              aria-label="Toggle navigation menu"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gray-100 py-3 space-y-1 animate-fade-in bg-white">
            {isAuthenticated && user ? (
              <>
                <div className="px-3 py-2 bg-peach-50/50 rounded-lg mb-2">
                  <div className="text-sm font-bold text-gray-900">{user.name}</div>
                  <div className="text-xs text-gray-500">{user.email}</div>
                </div>

                <Link
                  to="/dashboard"
                  onClick={closeMenu}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-peach-50 hover:text-peach-700"
                >
                  Dashboard
                </Link>
                <Link
                  to="/connections"
                  onClick={closeMenu}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-peach-50 hover:text-peach-700"
                >
                  Connections & Requests
                </Link>
                <Link
                  to="/sessions"
                  onClick={closeMenu}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-peach-50 hover:text-peach-700"
                >
                  Learning Sessions
                </Link>
                <Link
                  to="/profile"
                  onClick={closeMenu}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-peach-700 hover:bg-peach-50 font-semibold"
                >
                  My Profile
                </Link>

                {user.role === 'admin' && (
                  <Link
                    to="/admin/dashboard"
                    onClick={closeMenu}
                    className="block px-3 py-2 rounded-lg text-sm font-medium text-purple-700 hover:bg-purple-50 font-semibold"
                  >
                    Admin Panel
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 mt-1"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="space-y-1 pt-1">
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={closeMenu}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-peach-700 bg-peach-50"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
