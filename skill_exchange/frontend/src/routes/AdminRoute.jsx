import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AdminRoute({ children }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] p-6 bg-[#f8f9fa]">
        <LoadingSpinner message="Verifying administrator credentials..." size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.role !== 'admin') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[70vh] p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
        <p className="text-gray-600 max-w-md mb-6 text-sm">
          You do not have permission to access the Administrator Panel. This section is restricted to accounts with an <code className="px-1.5 py-0.5 rounded bg-gray-100 text-red-700 font-mono text-xs">admin</code> role.
        </p>
        <div className="flex items-center space-x-3">
          <Link
            to="/dashboard"
            className="px-4 py-2 bg-peach-600 text-white font-medium rounded-lg hover:bg-peach-700 transition-colors shadow-sm text-sm"
          >
            Return to User Dashboard
          </Link>
          <Link
            to="/profile"
            className="px-4 py-2 bg-white text-gray-700 border border-gray-300 font-medium rounded-lg hover:bg-gray-50 transition-colors text-sm"
          >
            My Profile
          </Link>
        </div>
      </div>
    );
  }

  return children;
}

