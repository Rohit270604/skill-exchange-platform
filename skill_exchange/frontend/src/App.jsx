import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AmbientBackground from './components/AmbientBackground';
import Navbar from './components/Navbar';
import AppShell from './components/AppShell';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import MyProfile from './pages/MyProfile';
import EditProfile from './pages/EditProfile';
import PublicProfile from './pages/PublicProfile';
import Connections from './pages/Connections';
import LearningSessions from './pages/LearningSessions';
import VideoRoom from './pages/VideoRoom';
import ProtectedRoute from './routes/ProtectedRoute';
import AdminRoute from './routes/AdminRoute';
import LoadingSpinner from './components/LoadingSpinner';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminSkills from './pages/admin/AdminSkills';
import AdminReports from './pages/admin/AdminReports';

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <LoadingSpinner message="Checking session..." size="md" />
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

function HomePage() {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <LoadingSpinner message="Loading..." size="md" />
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <Landing />;
}

function AuthenticatedShell({ children }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

function PublicProfileWrapper() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return (
      <AppShell>
        <PublicProfile />
      </AppShell>
    );
  }
  return <PublicProfile />;
}

function AppContent() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isVideoRoomRoute = /^\/sessions\/[^/]+\/room/.test(location.pathname);

  const showTopNavbar =
    !isAdminRoute &&
    (location.pathname === '/' ||
      location.pathname === '/login' ||
      location.pathname === '/register' ||
      (location.pathname.startsWith('/users/') && !isAuthenticated) ||
      isVideoRoomRoute);

  return (
    <div className="min-h-screen text-gray-900 flex flex-col font-sans relative">
      <AmbientBackground subtle={isAdminRoute} />
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        {showTopNavbar && <Navbar />}
        <main className="flex-1 flex flex-col min-w-0">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <Login />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <Register />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <AuthenticatedShell>
                  <Dashboard />
                </AuthenticatedShell>
              }
            />
            <Route
              path="/profile"
              element={
                <AuthenticatedShell>
                  <MyProfile />
                </AuthenticatedShell>
              }
            />
            <Route
              path="/profile/edit"
              element={
                <AuthenticatedShell>
                  <EditProfile />
                </AuthenticatedShell>
              }
            />
            <Route
              path="/connections"
              element={
                <AuthenticatedShell>
                  <Connections />
                </AuthenticatedShell>
              }
            />
            <Route
              path="/sessions"
              element={
                <AuthenticatedShell>
                  <LearningSessions />
                </AuthenticatedShell>
              }
            />
            <Route
              path="/sessions/:sessionId/room"
              element={
                <ProtectedRoute>
                  <VideoRoom />
                </ProtectedRoute>
              }
            />
            <Route path="/users/:userId" element={<PublicProfileWrapper />} />

            {/* Protected Administrator Routes */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route
              path="/admin/dashboard"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <AdminRoute>
                  <AdminUsers />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/skills"
              element={
                <AdminRoute>
                  <AdminSkills />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <AdminRoute>
                  <AdminReports />
                </AdminRoute>
              }
            />

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}
