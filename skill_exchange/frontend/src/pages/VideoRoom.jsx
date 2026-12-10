import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import sessionService from '../services/sessionService';
import JitsiMeeting from '../components/JitsiMeeting';
import LoadingSpinner from '../components/LoadingSpinner';

export default function VideoRoom() {
  const { sessionId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [sessionDetails, setSessionDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [jitsiState, setJitsiState] = useState('connecting');

  useEffect(() => {
    let isMounted = true;

    async function authorizeAndJoin() {
      setLoading(true);
      setError(null);
      try {
        const data = await sessionService.joinSession(sessionId);
        if (isMounted) {
          setSessionDetails(data);
        }
      } catch (err) {
        console.error('Failed to authorize learning session join:', err);
        if (isMounted) {
          setError(
            err.response?.data?.detail ||
              'Unable to enter the video room. Please check if this session is confirmed and you are an invited participant.'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    if (sessionId) {
      authorizeAndJoin();
    }

    return () => {
      isMounted = false;
    };
  }, [sessionId]);

  const handleLeaveMeeting = () => {
    navigate('/sessions', {
      state: { message: 'You left the learning session.' },
    });
  };

  const handleCompleteSession = async () => {
    if (!sessionId) return;
    setIsCompleting(true);
    try {
      await sessionService.completeSession(sessionId);
      navigate('/sessions', {
        state: { message: 'Session marked as completed successfully! Thank you for exchanging knowledge.' },
      });
    } catch (err) {
      console.error('Failed to complete session:', err);
      setToastMessage(err.response?.data?.detail || 'Failed to complete session.');
      setTimeout(() => setToastMessage(''), 4000);
      setIsCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-[calc(100dvh-65px)] bg-[#f8f9fa] text-gray-900 p-6">
        <div className="glass-card border border-gray-200 rounded-2xl p-8 text-center shadow-sm max-w-sm w-full">
          <LoadingSpinner message="Securing video room and authorizing participant..." size="lg" />
          <p className="text-xs text-gray-500 mt-1">Connecting to your scheduled learning session...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#f8f9fa] h-[calc(100dvh-65px)]">
        <div className="max-w-md w-full glass-card border border-gray-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto">
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-gray-900">Room Entry Access Denied</h2>
          <p className="text-sm text-gray-600">{error}</p>
          <div className="pt-2">
            <Link
              to="/sessions"
              className="inline-flex items-center px-4 py-2 rounded-xl text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-colors shadow-sm"
            >
              ← Back to Learning Sessions
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const partnerName =
    sessionDetails?.partner_info?.name ||
    sessionDetails?.partner_name ||
    'Connected Peer';

  const statusLabel =
    jitsiState === 'joined'
      ? 'In Call'
      : sessionDetails?.status
        ? sessionDetails.status.charAt(0).toUpperCase() + sessionDetails.status.slice(1)
        : 'Ready';

  const isStatusLive = jitsiState === 'joined' || sessionDetails?.status === 'live';

  const meetingDomain = sessionDetails?.domain || 'meet.jit.si';
  const meetingUrl =
    sessionDetails?.meeting_url ||
    (sessionDetails?.room_name ? `https://${meetingDomain}/${sessionDetails.room_name}` : '');

  return (
    <div className="flex flex-col bg-gray-950 text-white h-[calc(100dvh-65px)] min-h-0 w-full overflow-hidden">
      {/* Compact Session Header Bar */}
      <div className="shrink-0 bg-white border-b border-gray-200 text-gray-900 px-3 sm:px-5 py-2 sm:py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 z-20 shadow-xs">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            id="back-to-sessions-btn"
            onClick={handleLeaveMeeting}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 border border-gray-200/80 transition-colors shrink-0"
            title="Leave and return to sessions"
            aria-label="Leave and return to sessions"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm sm:text-base font-bold text-gray-900 tracking-tight truncate max-w-[200px] sm:max-w-xs lg:max-w-md">
                {sessionDetails?.title || 'Learning Session'}
              </h1>

              {sessionDetails?.skill_name && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold bg-peach-50 text-peach-700 border border-peach-200 shrink-0">
                  {sessionDetails.skill_name}
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${
                  isStatusLive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-gray-100 text-gray-700 border-gray-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isStatusLive ? 'bg-peach-500 animate-pulse' : 'bg-gray-400'
                  }`}
                />
                {statusLabel}
              </span>
            </div>

            <p className="text-xs text-gray-500 truncate mt-0.5">
              Participant:{' '}
              <span className="text-gray-800 font-semibold">{partnerName}</span>
            </p>
          </div>
        </div>

        {/* Room Header Controls */}
        <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
          {toastMessage && (
            <span className="text-xs text-red-600 hidden md:inline-block font-medium">
              {toastMessage}
            </span>
          )}

          {meetingUrl && (
            <a
              href={meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open this Jitsi room directly in a new tab"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              <span>Open in Tab</span>
            </a>
          )}

          <button
            type="button"
            id="complete-session-btn"
            onClick={handleCompleteSession}
            disabled={isCompleting}
            className="min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-peach-500 hover:bg-peach-600 text-white transition-all shadow-sm btn-green-glow active:scale-[0.98] disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
            </svg>
            <span>{isCompleting ? 'Finishing...' : 'End & Complete Session'}</span>
          </button>

          <button
            type="button"
            id="leave-session-btn"
            onClick={handleLeaveMeeting}
            className="min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors"
          >
            Leave
          </button>
        </div>
      </div>

      {/* Embedded Jitsi Meeting Canvas */}
      <div className="flex-1 min-h-0 w-full relative bg-gray-950">
        {sessionDetails?.room_name ? (
          <JitsiMeeting
            domain={meetingDomain}
            roomName={sessionDetails.room_name}
            meetingUrl={meetingUrl}
            displayName={
              sessionDetails.user_info?.displayName ||
              sessionDetails.display_name ||
              user?.name ||
              'Member'
            }
            userEmail={
              sessionDetails.user_info?.email ||
              sessionDetails.user_email ||
              user?.email ||
              ''
            }
            avatarUrl={
              sessionDetails.user_info?.avatarUrl ||
              user?.profile?.profile_photo_url ||
              ''
            }
            onLeave={handleLeaveMeeting}
            onConnectionStateChange={setJitsiState}
            onError={(err) => console.warn('Jitsi runtime event:', err)}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center bg-gray-950">
            <div className="max-w-sm bg-white text-gray-900 rounded-2xl p-6 border border-gray-200 shadow-lg space-y-3">
              <h2 className="text-base font-bold">Meeting Room Unavailable</h2>
              <p className="text-sm text-gray-600">
                No room identifier was returned for this session. Please return to Learning Sessions and try again.
              </p>
              <button
                type="button"
                onClick={handleLeaveMeeting}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-peach-500 hover:bg-peach-600 text-white transition-colors"
              >
                Back to Learning Sessions
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
