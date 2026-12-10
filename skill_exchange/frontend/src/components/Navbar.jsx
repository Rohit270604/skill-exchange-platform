import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from './BrandLogo';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const closeMenu = () => setMobileMenuOpen(false);
  const isLanding = location.pathname === '/';

  return (
    <header className="glass-nav border-b border-gray-200/80 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" onClick={closeMenu} className="focus:outline-none rounded-xl">
            <BrandLogo />
          </Link>

          {isLanding && !isAuthenticated && (
            <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-gray-600">
              <a href="#features" className="hover:text-peach-600 transition-colors">
                Features
              </a>
              <a href="#how-it-works" className="hover:text-peach-600 transition-colors">
                How It Works
              </a>
            </nav>
          )}

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-3">
            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard"
                  className="px-3.5 py-2 text-sm font-semibold text-peach-700 bg-peach-50 hover:bg-peach-100 border border-peach-200 rounded-xl transition-colors"
                >
                  Go to Dashboard
                </Link>
                <button
                  id="navbar-logout-btn"
                  onClick={handleLogout}
                  className="px-3.5 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-100 border border-gray-200 rounded-xl transition-colors"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex items-center space-x-2.5">
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-semibold text-gray-700 hover:text-peach-700 hover:bg-peach-50/70 rounded-xl transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-peach-500 text-white hover:bg-peach-600 transition-all shadow-sm btn-green-glow active:scale-[0.98]"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Toggle Button */}
          <div className="flex md:hidden items-center">
            <button
              type="button"
              id="mobile-menu-toggle"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100/80 transition-colors"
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
          <div className="md:hidden border-t border-gray-200/70 py-3 space-y-1.5 animate-fade-in">
            {isLanding && !isAuthenticated && (
              <>
                <a
                  href="#features"
                  onClick={closeMenu}
                  className="flex items-center min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-peach-50 hover:text-peach-700"
                >
                  Features
                </a>
                <a
                  href="#how-it-works"
                  onClick={closeMenu}
                  className="flex items-center min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-peach-50 hover:text-peach-700"
                >
                  How It Works
                </a>
              </>
            )}
            {isAuthenticated && user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={closeMenu}
                  className="flex items-center min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-semibold text-peach-700 bg-peach-50"
                >
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center min-h-[44px] text-left px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <div className="space-y-1.5 pt-1">
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="flex items-center min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={closeMenu}
                  className="flex items-center justify-center min-h-[44px] px-3 py-2.5 rounded-xl text-sm font-semibold text-white bg-peach-500 text-center shadow-sm"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
