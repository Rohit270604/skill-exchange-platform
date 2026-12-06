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
      <div className="flex-1 flex flex-col items-center justify-center min-h-[70vh] bg-gray-900 text-white p-6">
        <LoadingSpinner message="Securing video room and authorizing participant..." size="lg" />
        <p className="text-xs text-gray-400 mt-3">Connecting to encrypted peer exchange channel...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#f8f9fa] min-h-[60vh]">
        <div className="max-w-md w-full bg-white border border-gray-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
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

  return (
    <div className="flex-1 flex flex-col bg-gray-950 text-white h-[calc(100vh-4rem)] overflow-hidden">
      {/* Room Header Bar */}
      <div className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between gap-4 z-20">
        <div className="flex items-center space-x-3 min-w-0">
          <button
            type="button"
            id="back-to-sessions-btn"
            onClick={handleLeaveMeeting}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
            title="Leave and go back"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>

          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h1 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                {sessionDetails?.title || 'Learning Session'}
              </h1>
              {sessionDetails?.skill_name && (
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-peach-500/20 text-peach-300 border border-peach-500/30">
                  {sessionDetails.skill_name}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 truncate">
              Peer Partner:{' '}
              <span className="text-gray-200 font-medium">
                {sessionDetails?.partner_name || 'Connected Peer'}
              </span>
            </p>
          </div>
        </div>

        {/* Room Header Controls */}
        <div className="flex items-center space-x-2.5 flex-shrink-0">
          {toastMessage && (
            <span className="text-xs text-red-400 hidden md:inline-block font-medium">
              {toastMessage}
            </span>
          )}

          <button
            type="button"
            id="complete-session-btn"
            onClick={handleCompleteSession}
            disabled={isCompleting}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 flex items-center space-x-1.5"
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
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600/80 hover:bg-red-600 text-white transition-all shadow-sm"
          >
            Leave
          </button>
        </div>
      </div>

      {/* Embedded Jitsi Meeting Canvas */}
      <div className="flex-1 w-full h-full relative bg-gray-900">
        {sessionDetails?.room_name && (
          <JitsiMeeting
            domain={sessionDetails.domain || 'meet.jit.si'}
            roomName={sessionDetails.room_name}
            displayName={sessionDetails.display_name || user?.name || 'Member'}
            userEmail={sessionDetails.user_email || user?.email || ''}
            avatarUrl={user?.profile?.profile_photo_url || ''}
            onLeave={handleLeaveMeeting}
            onError={(err) => console.warn('Jitsi runtime event:', err)}
          />
        )}
      </div>
    </div>
  );
}
