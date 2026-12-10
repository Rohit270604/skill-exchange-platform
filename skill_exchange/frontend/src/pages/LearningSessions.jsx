import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import sessionService from '../services/sessionService';
import Avatar from '../components/Avatar';
import { SkeletonList } from '../components/SkeletonCard';
import ScheduleSessionModal from '../components/ScheduleSessionModal';

function formatDateTime(dateStr) {
  if (!dateStr) return 'Not scheduled';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

function SessionStatusPill({ status }) {
  switch (status) {
    case 'live':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-200 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-red-600 mr-1.5" />
          LIVE NOW
        </span>
      );
    case 'scheduled':
    case 'accepted':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-300">
          <svg className="w-3 h-3 mr-1 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
          </svg>
          Confirmed
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-ping" />
          Pending Response
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-50 text-peach-700 border border-peach-200">
          Completed
        </span>
      );
    case 'cancelled':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
          Cancelled
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
          Declined
        </span>
      );
    default:
      return null;
  }
}

export default function LearningSessions() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('upcoming'); // 'upcoming' | 'incoming' | 'sent' | 'history'
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [toast, setToast] = useState(null);

  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await sessionService.getSessions({ type: activeTab });
      setSessions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load learning sessions:', err);
      setError(err.response?.data?.detail || 'Failed to load learning sessions.');
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleAccept = async (sessionId, title) => {
    setActionLoadingId(sessionId);
    try {
      await sessionService.acceptSession(sessionId);
      showToast(`Session "${title}" has been confirmed!`);
      fetchSessions();
    } catch (err) {
      console.error('Failed to accept session:', err);
      showToast(err.response?.data?.detail || 'Failed to accept session.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (sessionId, title) => {
    setActionLoadingId(sessionId);
    try {
      await sessionService.rejectSession(sessionId);
      showToast(`Session "${title}" was declined.`);
      fetchSessions();
    } catch (err) {
      console.error('Failed to reject session:', err);
      showToast(err.response?.data?.detail || 'Failed to decline session.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleCancel = async (sessionId, title) => {
    setActionLoadingId(sessionId);
    try {
      await sessionService.cancelSession(sessionId);
      showToast(`Session "${title}" cancelled.`);
      fetchSessions();
    } catch (err) {
      console.error('Failed to cancel session:', err);
      showToast(err.response?.data?.detail || 'Failed to cancel session.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleComplete = async (sessionId, title) => {
    setActionLoadingId(sessionId);
    try {
      await sessionService.completeSession(sessionId);
      showToast(`Session "${title}" marked as completed!`);
      fetchSessions();
    } catch (err) {
      console.error('Failed to complete session:', err);
      showToast(err.response?.data?.detail || 'Failed to complete session.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const tabs = [
    { id: 'upcoming', label: 'Upcoming Sessions' },
    { id: 'incoming', label: 'Incoming Requests' },
    { id: 'sent', label: 'Sent Requests' },
    { id: 'history', label: 'Session History' },
  ];

  return (
    <div className="flex-1 py-6 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="max-w-6xl mx-auto space-y-6">
        {toast && (
          <div
            id="sessions-toast"
            className={`rounded-xl px-4 py-3 flex items-center justify-between gap-3 shadow-sm animate-fade-in ${
              toast.type === 'error'
                ? 'bg-red-50 border border-red-200 text-red-800'
                : 'bg-peach-50 border border-peach-200 text-peach-900'
            }`}
          >
            <div className="flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${toast.type === 'error' ? 'bg-red-500' : 'bg-peach-500'}`} />
              <p className="text-sm font-semibold">{toast.message}</p>
            </div>
            <button onClick={() => setToast(null)} className="p-1 hover:opacity-75" aria-label="Dismiss notification">
              ✕
            </button>
          </div>
        )}

        {/* Top Header Card */}
        <div className="glass-card border border-gray-200/80 rounded-2xl p-6 shadow-glass flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
          <div className="space-y-1 relative z-10">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </span>
              <h1 className="text-xl sm:text-2xl font-display font-extrabold text-gray-900 tracking-tight">
                Live Video Learning
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-gray-600 max-w-xl">
              Conduct live 1-on-1 teaching sessions with peers using embedded Jitsi video calls, audio, and screen sharing.
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              id="schedule-new-session-btn"
              onClick={() => setIsScheduleModalOpen(true)}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-all shadow-sm btn-green-glow active:scale-[0.98] flex items-center justify-center space-x-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
              </svg>
              <span>Schedule Learning Session</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="glass-card border border-gray-200/80 rounded-2xl p-1.5 shadow-2xs grid grid-cols-2 lg:grid-cols-4 gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] text-center px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all ${
                activeTab === tab.id
                  ? 'bg-peach-100 text-peach-900 border border-peach-200 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-white/80'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading && <SkeletonList count={3} />}

        {!loading && error && (
          <div className="glass-card border border-red-200 rounded-2xl p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-red-800">{error}</p>
            <button
              onClick={fetchSessions}
              className="px-4 py-2 text-xs font-semibold rounded-xl text-white bg-peach-500 hover:bg-peach-600"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && sessions.length === 0 && (
          <div className="glass-card border border-dashed border-gray-300 rounded-2xl p-8 text-center space-y-3 shadow-glass">
            <div className="w-12 h-12 rounded-2xl bg-peach-100 text-peach-700 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-bold text-gray-900">
                {activeTab === 'upcoming' && 'No Upcoming Learning Sessions'}
                {activeTab === 'incoming' && 'No Incoming Session Requests'}
                {activeTab === 'sent' && 'No Pending Sent Requests'}
                {activeTab === 'history' && 'No Past Sessions Yet'}
              </h3>
              <p className="text-xs sm:text-sm text-gray-500">
                {activeTab === 'upcoming' && 'Schedule a video session with one of your connected peers to start learning together.'}
                {activeTab === 'incoming' && 'When connected peers invite you to a learning session, they will appear here.'}
                {activeTab === 'sent' && 'Session requests you send to your partners will be shown here until accepted.'}
                {activeTab === 'history' && 'Concluded, cancelled, and past sessions will be archived here for reference.'}
              </p>
            </div>
            <button
              onClick={() => setIsScheduleModalOpen(true)}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-white bg-peach-500 hover:bg-peach-600 shadow-sm btn-green-glow transition-all"
            >
              Schedule a Session
            </button>
          </div>
        )}

        {!loading && !error && sessions.length > 0 && (
          <div className="space-y-4">
            {sessions.map((sess) => {
              const isCreator = sess.created_by === user?.id;
              const partner = sess.partner || {};
              const partnerId = partner.id;
              const isLive = sess.status === 'live';
              const canJoin = sess.can_join;
              const isBusy = actionLoadingId === sess.id;

              return (
                <div
                  key={sess.id}
                  id={`session-card-${sess.id}`}
                  className={`glass-card border rounded-2xl p-5 sm:p-6 shadow-glass hover:shadow-md transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                    isLive ? 'border-red-300 ring-2 ring-red-100' : 'border-gray-200/80 hover:border-peach-300'
                  }`}
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <Link to={`/users/${partnerId}`} className="flex-shrink-0 group">
                      <Avatar
                        src={partner.avatar_url}
                        name={partner.name}
                        size="md"
                        className="ring-2 ring-peach-100 group-hover:ring-peach-400 transition-all"
                      />
                    </Link>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-display font-bold text-gray-900 tracking-tight break-words min-w-0">
                          {sess.title}
                        </h3>
                        <SessionStatusPill status={sess.status} />
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-peach-50 text-peach-700 border border-peach-200">
                          {sess.skill_name}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-gray-500">
                        <span className="flex items-center gap-1 font-medium text-gray-700">
                          With{' '}
                          <Link to={`/users/${partnerId}`} className="text-peach-700 font-semibold hover:underline">
                            {partner.name || 'Peer'}
                          </Link>
                          <span className="text-gray-400">
                            {isCreator ? '(Invited by you)' : '(Invited you)'}
                          </span>
                        </span>
                        <span className="text-gray-300">•</span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-white border border-gray-200/80 text-gray-700 font-medium">
                          <svg className="w-3.5 h-3.5 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {formatDateTime(sess.scheduled_at)}
                        </span>
                      </div>

                      {sess.description && (
                        <p className="text-xs text-gray-600 line-clamp-2 bg-[#f8f9fa]/90 p-2.5 rounded-xl border border-gray-200/70">
                          {sess.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-gray-200/70">
                    {canJoin && (
                      <Link
                        to={`/sessions/${sess.id}/room`}
                        id={`join-session-btn-${sess.id}`}
                        className={`inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-sm transition-all active:scale-[0.98] ${
                          isLive
                            ? 'bg-red-600 hover:bg-red-700 animate-pulse'
                            : 'bg-peach-500 hover:bg-peach-600 btn-green-glow'
                        }`}
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        <span>{isLive ? 'Join Live Meeting' : 'Join Video Session'}</span>
                      </Link>
                    )}

                    {!isCreator && sess.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          id={`accept-session-${sess.id}`}
                          onClick={() => handleAccept(sess.id, sess.title)}
                          disabled={isBusy}
                          className="px-4 py-2 text-xs font-semibold rounded-xl bg-peach-500 hover:bg-peach-600 text-white shadow-sm btn-green-glow transition-all disabled:opacity-50"
                        >
                          {isBusy ? 'Processing...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          id={`reject-session-${sess.id}`}
                          onClick={() => handleReject(sess.id, sess.title)}
                          disabled={isBusy}
                          className="px-3.5 py-2 text-xs font-medium rounded-xl text-gray-700 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 transition-colors disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {(sess.status === 'pending' || sess.status === 'scheduled' || sess.status === 'accepted') && (
                      <button
                        type="button"
                        id={`cancel-session-${sess.id}`}
                        onClick={() => handleCancel(sess.id, sess.title)}
                        disabled={isBusy}
                        className="px-3 py-2 text-xs font-medium rounded-xl text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
                      >
                        Cancel
                      </button>
                    )}

                    {isLive && (
                      <button
                        type="button"
                        id={`complete-session-${sess.id}`}
                        onClick={() => handleComplete(sess.id, sess.title)}
                        disabled={isBusy}
                        className="px-3 py-2 text-xs font-semibold rounded-xl text-peach-800 bg-peach-50 hover:bg-peach-100 border border-peach-200 transition-colors"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ScheduleSessionModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        onSuccess={() => {
          showToast('Learning session scheduled successfully!');
          fetchSessions();
        }}
      />
    </div>
  );
}
