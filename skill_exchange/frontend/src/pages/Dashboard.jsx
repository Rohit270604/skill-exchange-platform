import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import recommendationService from '../services/recommendationService';
import connectionService from '../services/connectionService';
import RecommendationCard from '../components/RecommendationCard';
import ConnectModal from '../components/ConnectModal';
import { SkeletonCardGrid } from '../components/SkeletonCard';

export default function Dashboard() {
  const { user } = useAuth();

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [connectionStatusMap, setConnectionStatusMap] = useState({});
  const [connectionStats, setConnectionStats] = useState({ accepted: 0, pending: 0 });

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
      let acceptedCount = 0;
      let pendingCount = 0;
      (sent || []).forEach((c) => {
        if (c.status === 'accepted') {
          map[c.receiver_id] = 'accepted';
          acceptedCount += 1;
        } else if (c.status === 'pending') {
          if (!map[c.receiver_id]) map[c.receiver_id] = 'pending';
          pendingCount += 1;
        }
      });
      (received || []).forEach((c) => {
        if (c.status === 'accepted') {
          map[c.sender_id] = 'accepted';
          acceptedCount += 1;
        } else if (c.status === 'pending') {
          if (!map[c.sender_id]) map[c.sender_id] = 'pending';
          pendingCount += 1;
        }
      });
      setConnectionStatusMap(map);
      setConnectionStats({ accepted: acceptedCount, pending: pendingCount });
    } catch (err) {
      console.error('Failed to load user connections:', err);
    }
  };

  useEffect(() => {
    fetchRecommendations();
    fetchConnections();
  }, []);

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
      setConnectionStats((prev) => ({ ...prev, pending: prev.pending + 1 }));
    }
    setConnectSuccessToast(`Connection request sent to ${connectModalUser?.name || 'member'}!`);
    setTimeout(() => setConnectSuccessToast(''), 4500);
  };

  return (
    <div className="flex-1 py-6 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="max-w-7xl mx-auto space-y-6">
        {connectSuccessToast && (
          <div
            id="connect-success-toast"
            className="rounded-xl bg-peach-50/95 backdrop-blur-sm border border-peach-200 px-4 py-3 text-peach-900 flex items-center justify-between gap-3 shadow-sm animate-fade-in"
          >
            <div className="flex items-center space-x-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-peach-500 animate-ping" />
              <p className="text-sm font-semibold">{connectSuccessToast}</p>
            </div>
            <button
              onClick={() => setConnectSuccessToast('')}
              className="text-peach-700 hover:text-peach-900 p-1 rounded-lg hover:bg-peach-100/70 transition-colors"
              aria-label="Dismiss notification"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Personalized Welcome Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-peach-200/70 bg-gradient-to-br from-white/95 via-peach-50/60 to-peach-100/50 backdrop-blur-md p-6 sm:p-7 shadow-glass">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-grid-subtle opacity-80 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute -top-16 -right-12 w-64 h-64 bg-peach-400/15 rounded-full blur-3xl pointer-events-none"
          />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-peach-500 mr-1.5" />
                  Active Member
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-gray-900 tracking-tight break-words">
                Welcome back, <span className="text-peach-600 break-words">{user?.name}</span>
              </h1>
              <p className="text-sm text-gray-600 max-w-2xl">
                {user?.bio
                  ? user.bio
                  : 'Explore skill-matched community members, manage peer connections, and schedule live video sessions.'}
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-shrink-0">
              <Link
                to="/profile"
                id="dashboard-manage-skills-btn"
                className="min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 rounded-xl transition-all shadow-sm btn-green-glow active:scale-[0.98] inline-flex items-center space-x-1.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                <span>Update Skills</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Compact Quick-Access Cards (only real data) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/profile"
            className="group glass-card border border-gray-200/80 hover:border-peach-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-glass transition-all duration-200 flex items-center justify-between gap-4"
          >
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-900 group-hover:text-peach-700 transition-colors">
                  Skills & Profile
                </div>
                <div className="text-xs text-gray-500 truncate">
                  {loading ? 'Checking matches...' : `${recommendations.length} skill matches found`}
                </div>
              </div>
            </div>
            <span className="text-gray-400 group-hover:text-peach-600 transition-colors text-sm font-semibold">&rarr;</span>
          </Link>

          <Link
            to="/connections"
            className="group glass-card border border-gray-200/80 hover:border-peach-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-glass transition-all duration-200 flex items-center justify-between gap-4"
          >
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-900 group-hover:text-peach-700 transition-colors">
                  Connections
                </div>
                <div className="text-xs text-gray-500 truncate">
                  {connectionStats.accepted} connected · {connectionStats.pending} pending
                </div>
              </div>
            </div>
            <span className="text-gray-400 group-hover:text-peach-600 transition-colors text-sm font-semibold">&rarr;</span>
          </Link>

          <Link
            to="/sessions"
            className="group glass-card border border-gray-200/80 hover:border-peach-300 rounded-2xl p-4 sm:p-5 shadow-2xs hover:shadow-glass transition-all duration-200 flex items-center justify-between gap-4"
          >
            <div className="flex items-center space-x-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-gray-900 group-hover:text-peach-700 transition-colors">
                  Learning Sessions
                </div>
                <div className="text-xs text-gray-500 truncate">
                  Schedule & join Jitsi video calls
                </div>
              </div>
            </div>
            <span className="text-gray-400 group-hover:text-peach-600 transition-colors text-sm font-semibold">&rarr;</span>
          </Link>
        </section>

        {/* Skill Recommendations Section */}
        <section aria-labelledby="recommendation-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-200/80">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </span>
                <h2 id="recommendation-heading" className="text-lg sm:text-xl font-display font-bold text-gray-900 tracking-tight">
                  Recommended for you
                </h2>
                {!loading && !error && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                    {recommendations.length}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                Community members who know skills you want to learn, ranked by match score.
              </p>
            </div>

            <button
              type="button"
              id="refresh-recommendations-btn"
              onClick={fetchRecommendations}
              disabled={loading}
              className="min-h-[42px] inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-700 hover:text-peach-700 bg-white/90 hover:bg-peach-50 border border-gray-200 hover:border-peach-300 shadow-2xs transition-all self-start sm:self-auto disabled:opacity-50"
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
            <div id="recommendations-loading">
              <SkeletonCardGrid count={3} />
            </div>
          )}

          {!loading && error && (
            <div
              id="recommendations-error"
              className="glass-card border border-red-200 rounded-2xl p-6 text-center space-y-3 shadow-sm"
            >
              <div className="w-11 h-11 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
                <span>Try Again</span>
              </button>
            </div>
          )}

          {!loading && !error && recommendations.length === 0 && (
            <div
              id="recommendations-empty"
              className="glass-card border border-dashed border-peach-300 rounded-2xl p-6 shadow-glass flex flex-col sm:flex-row items-center justify-between gap-5"
            >
              <div className="flex items-center gap-4 text-center sm:text-left flex-col sm:flex-row">
                <div className="w-12 h-12 rounded-2xl bg-peach-100 text-peach-700 border border-peach-200 flex items-center justify-center flex-shrink-0">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">No Skill Recommendations Yet</h3>
                  <p className="text-xs sm:text-sm text-gray-600 mt-0.5 max-w-xl">
                    Add skills you want to learn on your profile so our matching engine can surface compatible mentors and swap partners.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto flex-shrink-0">
                <Link
                  to="/profile"
                  id="empty-add-skills-btn"
                  className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-all shadow-sm btn-green-glow inline-flex items-center justify-center space-x-1.5"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  <span>Add Wanted Skills</span>
                </Link>
                <Link
                  to="/profile/edit"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-300 shadow-2xs transition-colors"
                >
                  Edit Profile
                </Link>
              </div>
            </div>
          )}

          {!loading && !error && recommendations.length > 0 && (
            <div
              id="recommendations-grid"
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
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
