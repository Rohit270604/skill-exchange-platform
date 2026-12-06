import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import sessionService from '../services/sessionService';
import Avatar from '../components/Avatar';
import LoadingSpinner from '../components/LoadingSpinner';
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
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200">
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
  const navigate = useNavigate();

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
    <div className="flex-1 bg-[#f8f9fa] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Toast Alert */}
        {toast && (
          <div
            id="sessions-toast"
            className={`rounded-xl p-4 flex items-center justify-between gap-3 shadow-sm animate-fade-in ${
              toast.type === 'error'
                ? 'bg-red-50 border border-red-200 text-red-800'
                : 'bg-peach-50 border border-peach-200 text-peach-800'
            }`}
          >
            <div className="flex items-center space-x-2">
              <span className={`w-2 h-2 rounded-full ${toast.type === 'error' ? 'bg-red-500' : 'bg-peach-500'}`} />
              <p className="text-sm font-semibold">{toast.message}</p>
            </div>
            <button onClick={() => setToast(null)} className="p-1 hover:opacity-75">✕</button>
          </div>
        )}

        {/* Top Header Card */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-72 h-72 bg-peach-500/5 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />

          <div className="space-y-1 relative z-10">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-peach-100 text-peach-700">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                Live Video Learning
              </h1>
            </div>
            <p className="text-sm text-gray-600 max-w-xl">
              Conduct live 1-on-1 teaching sessions with peers using embedded video calls, audio, and screen sharing.
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-3">
            <button
              type="button"
              id="schedule-new-session-btn"
              onClick={() => setIsScheduleModalOpen(true)}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-all shadow-sm active:scale-[0.98] flex items-center space-x-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
              </svg>
              <span>Schedule Learning Session</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border border-gray-200 rounded-xl p-1.5 shadow-2xs flex flex-wrap gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-[140px] text-center px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-all ${
                activeTab === tab.id
                  ? 'bg-peach-50 text-peach-800 border border-peach-200 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        {loading && (
          <div className="py-16 bg-white rounded-2xl border border-gray-200 shadow-sm flex items-center justify-center">
            <LoadingSpinner message="Loading your learning sessions..." size="lg" />
          </div>
        )}

        {!loading && error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-3">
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
          <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-8 sm:p-12 text-center space-y-4 shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-peach-50 text-peach-600 flex items-center justify-center mx-auto shadow-2xs">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base sm:text-lg font-bold text-gray-900">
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
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-white bg-peach-500 hover:bg-peach-600 shadow-sm transition-all"
            >
              Schedule a Session
            </button>
          </div>
        )}

        {/* Sessions Grid / Cards */}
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
                  className={`bg-white border rounded-2xl p-5 sm:p-6 shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-5 ${
                    isLive ? 'border-red-300 ring-2 ring-red-100' : 'border-gray-200 hover:border-peach-300'
                  }`}
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <Link to={`/users/${partnerId}`} className="flex-shrink-0 group">
                      <Avatar
                        src={partner.avatar_url}
                        name={partner.name}
                        size="lg"
                        className="ring-2 ring-gray-100 group-hover:ring-peach-400 transition-all"
                      />
                    </Link>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-gray-900 tracking-tight truncate">
                          {sess.title}
                        </h3>
                        <SessionStatusPill status={sess.status} />
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-peach-50 text-peach-700 border border-peach-200">
                          {sess.skill_name}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1 font-medium text-gray-700">
                          With{' '}
                          <Link to={`/users/${partnerId}`} className="text-peach-700 hover:underline">
                            {partner.name || 'Peer'}
                          </Link>
                          {isCreator ? ' (Invited by you)' : ' (Invited you)'}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <svg className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {formatDateTime(sess.scheduled_at)}
                        </span>
                      </div>

                      {sess.description && (
                        <p className="text-xs text-gray-600 line-clamp-2 bg-[#f8f9fa] p-2.5 rounded-xl border border-gray-100">
                          {sess.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2.5 flex-shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-gray-100">
                    {/* Join Button for upcoming or live */}
                    {canJoin && (
                      <Link
                        to={`/sessions/${sess.id}/room`}
                        id={`join-session-btn-${sess.id}`}
                        className={`inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-sm transition-all active:scale-[0.98] ${
                          isLive
                            ? 'bg-red-600 hover:bg-red-700 animate-pulse'
                            : 'bg-peach-500 hover:bg-peach-600'
                        }`}
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        <span>{isLive ? 'Join Live Meeting' : 'Join Video Session'}</span>
                      </Link>
                    )}

                    {/* Incoming request actions */}
                    {!isCreator && sess.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          id={`accept-session-${sess.id}`}
                          onClick={() => handleAccept(sess.id, sess.title)}
                          disabled={isBusy}
                          className="px-4 py-2 text-xs font-semibold rounded-xl bg-peach-500 hover:bg-peach-600 text-white shadow-sm transition-all disabled:opacity-50"
                        >
                          {isBusy ? 'Processing...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          id={`reject-session-${sess.id}`}
                          onClick={() => handleReject(sess.id, sess.title)}
                          disabled={isBusy}
                          className="px-3.5 py-2 text-xs font-medium rounded-xl text-gray-700 hover:text-red-700 bg-gray-100 hover:bg-red-50 border border-gray-200 transition-colors disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {/* Cancel for pending or scheduled */}
                    {(sess.status === 'pending' || sess.status === 'scheduled' || sess.status === 'accepted') && (
                      <button
                        type="button"
                        id={`cancel-session-${sess.id}`}
                        onClick={() => handleCancel(sess.id, sess.title)}
                        disabled={isBusy}
                        className="px-3 py-2 text-xs font-medium rounded-xl text-gray-500 hover:text-red-600 hover:bg-gray-100 transition-colors"
                      >
                        Cancel
                      </button>
                    )}

                    {/* Complete button if live */}
                    {isLive && (
                      <button
                        type="button"
                        id={`complete-session-${sess.id}`}
                        onClick={() => handleComplete(sess.id, sess.title)}
                        disabled={isBusy}
                        className="px-3 py-2 text-xs font-medium rounded-xl text-gray-700 hover:text-blue-700 bg-gray-100 hover:bg-blue-50 border border-gray-200 transition-colors"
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
