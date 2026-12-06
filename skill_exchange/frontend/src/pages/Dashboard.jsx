import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import recommendationService from '../services/recommendationService';
import connectionService from '../services/connectionService';
import RecommendationCard from '../components/RecommendationCard';
import ConnectModal from '../components/ConnectModal';
import LoadingSpinner from '../components/LoadingSpinner';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectionStatusMap, setConnectionStatusMap] = useState({});

  const [connectModalUser, setConnectModalUser] = useState(null);
  const [defaultConnectMessage, setDefaultConnectMessage] = useState('');
  const [connectSuccessToast, setConnectSuccessToast] = useState('');

  const fetchRecommendations = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await recommendationService.getRecommendations({ limit: 10 });
      setRecommendations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load recommendations:', err);
      const detail =
        err.response?.data?.detail ||
        'Unable to load personalized recommendations. Please ensure your backend is reachable.';
      setError(typeof detail === 'string' ? detail : 'Failed to fetch recommendations.');
    } finally {
      setLoading(false);
    }
  };

  const fetchConnections = async () => {
    try {
      const [sent, received] = await Promise.all([
        connectionService.getSentConnections(),
        connectionService.getReceivedConnections(),
      ]);
      const map = {};
      (sent || []).forEach((c) => {
        if (c.status === 'accepted') map[c.receiver_id] = 'accepted';
        else if (c.status === 'pending' && !map[c.receiver_id]) map[c.receiver_id] = 'pending';
      });
      (received || []).forEach((c) => {
        if (c.status === 'accepted') map[c.sender_id] = 'accepted';
        else if (c.status === 'pending' && !map[c.sender_id]) map[c.sender_id] = 'pending';
      });
      setConnectionStatusMap(map);
    } catch (err) {
      console.error('Failed to load user connections:', err);
    }
  };

  useEffect(() => {
    fetchRecommendations();
    fetchConnections();
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleOpenConnectModal = (rec) => {
    setConnectModalUser(rec);
    const skillsText = rec.matching_skills?.slice(0, 3).join(', ') || 'skills';
    setDefaultConnectMessage(
      `Hi ${rec.name}! I noticed you know ${skillsText}. I would love to connect and exchange knowledge with you.`
    );
  };

  const handleConnectSuccess = () => {
    const targetUserId = connectModalUser?.user_id || connectModalUser?.id;
    if (targetUserId) {
      setConnectionStatusMap((prev) => ({
        ...prev,
        [targetUserId]: 'pending',
      }));
    }
    setConnectSuccessToast(`Connection request sent to ${connectModalUser?.name || 'member'}!`);
    setTimeout(() => setConnectSuccessToast(''), 4500);
  };

  return (
    <div className="flex-1 bg-[#f8f9fa] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {connectSuccessToast && (
          <div
            id="connect-success-toast"
            className="rounded-xl bg-peach-50 border border-peach-200 p-4 text-peach-800 flex items-center justify-between gap-3 shadow-sm animate-fade-in"
          >
            <div className="flex items-center space-x-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-peach-500 animate-ping" />
              <p className="text-sm font-semibold">{connectSuccessToast}</p>
            </div>
            <button
              onClick={() => setConnectSuccessToast('')}
              className="text-peach-700 hover:text-peach-900 p-1 rounded-lg"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="absolute top-0 right-0 w-80 h-80 bg-peach-500/5 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

          <div className="relative z-10 space-y-1.5">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                Dashboard
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-300">
                Active Member
              </span>
            </div>
            <p className="text-sm text-gray-600">
              Welcome back, <span className="text-peach-700 font-bold">{user?.name}</span>
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5">
            <Link
              to="/connections"
              id="dashboard-connections-btn"
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 rounded-xl transition-all shadow-sm flex items-center space-x-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <span>Connections & Requests</span>
            </Link>

            <Link
              to="/profile"
              id="dashboard-my-profile-btn"
              className="px-4 py-2.5 text-xs sm:text-sm font-semibold text-peach-700 hover:text-peach-800 bg-peach-50 hover:bg-peach-100 border border-peach-300 rounded-xl transition-all shadow-sm flex items-center space-x-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
              <span>View My Profile</span>
            </Link>

            <Link
              to="/profile/edit"
              id="dashboard-edit-profile-btn"
              className="px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-300 rounded-xl transition-colors shadow-sm flex items-center space-x-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              <span>Edit Profile</span>
            </Link>

            <button
              onClick={handleLogout}
              id="dashboard-logout-btn"
              className="px-3.5 py-2.5 text-xs sm:text-sm font-medium text-gray-500 hover:text-red-600 bg-transparent hover:bg-gray-100 rounded-xl transition-colors"
            >
              Sign Out
            </button>
          </div>
        </div>

        <section aria-labelledby="recommendation-heading" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-gray-200">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-peach-100 text-peach-700">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </span>
                <h2 id="recommendation-heading" className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                  Recommended for you
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Community members who know skills you want to learn, sorted by matching score.
              </p>
            </div>

            <button
              type="button"
              id="refresh-recommendations-btn"
              onClick={fetchRecommendations}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-300 shadow-sm transition-colors self-start sm:self-auto disabled:opacity-50"
              title="Refresh recommendations"
            >
              <svg
                className={`w-3.5 h-3.5 text-peach-600 ${loading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>Refresh Matches</span>
            </button>
          </div>

          {loading && (
            <div id="recommendations-loading" className="py-12 bg-white rounded-2xl border border-gray-200 shadow-sm">
              <LoadingSpinner message="Finding members who know skills you want to learn..." size="lg" />
            </div>
          )}

          {!loading && error && (
            <div
              id="recommendations-error"
              className="bg-red-50 border border-red-200 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm"
            >
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Unable to Load Recommendations</h3>
                <p className="text-xs sm:text-sm text-gray-600 mt-1 max-w-md mx-auto">{error}</p>
              </div>
              <button
                type="button"
                id="recommendations-retry-btn"
                onClick={fetchRecommendations}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-colors shadow-sm inline-flex items-center space-x-1.5"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>Try Again</span>
              </button>
            </div>
          )}

          {!loading && !error && recommendations.length === 0 && (
            <div
              id="recommendations-empty"
              className="bg-white border border-dashed border-gray-300 rounded-2xl p-8 sm:p-12 text-center space-y-4 shadow-sm"
            >
              <div className="w-16 h-16 rounded-2xl bg-peach-100 text-peach-700 flex items-center justify-center mx-auto shadow-sm">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg font-bold text-gray-900">No Skill Recommendations Yet</h3>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  We recommend members who know the skills you want to learn. Add wanted skills to your profile so our recommendation engine can find your ideal mentors and swap partners!
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/profile"
                  id="empty-add-skills-btn"
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-colors shadow-sm inline-flex items-center space-x-1.5"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  <span>Add Skills You Want to Learn</span>
                </Link>
                <Link
                  to="/profile/edit"
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-300 shadow-sm transition-colors"
                >
                  Edit Profile
                </Link>
              </div>
            </div>
          )}

          {!loading && !error && recommendations.length > 0 && (
            <div
              id="recommendations-grid"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {recommendations.map((rec) => {
                const recUserId = rec.user_id || rec.id;
                const status = connectionStatusMap[recUserId] || 'none';
                return (
                  <RecommendationCard
                    key={recUserId}
                    recommendation={rec}
                    onConnect={handleOpenConnectModal}
                    connectionStatus={status}
                    isConnected={status === 'pending' || status === 'accepted'}
                  />
                );
              })}
            </div>
          )}
        </section>

        <ConnectModal
          isOpen={!!connectModalUser}
          onClose={() => setConnectModalUser(null)}
          targetUser={connectModalUser}
          defaultMessage={defaultConnectMessage}
          onSuccess={handleConnectSuccess}
        />
      </div>
    </div>
  );
}
