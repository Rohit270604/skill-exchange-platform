import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import profileService from '../services/profileService';
import connectionService from '../services/connectionService';
import Avatar from '../components/Avatar';
import SkillBadge from '../components/SkillBadge';
import LoadingSpinner from '../components/LoadingSpinner';
import ConnectModal from '../components/ConnectModal';
import ContactModal from '../components/ContactModal';
import ScheduleSessionModal from '../components/ScheduleSessionModal';

export default function PublicProfile() {
  const { userId } = useParams();
  const { user: currentUser, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [connectionData, setConnectionData] = useState(null);
  const [connectionLoading, setConnectionLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [actionError, setActionError] = useState('');

  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

  const fetchPublicProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await profileService.getPublicProfile(userId);
      setProfileData(data);
    } catch (err) {
      console.error('Failed to load public profile:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchConnectionStatus = async () => {
    if (!isAuthenticated || !userId) return;
    setConnectionLoading(true);
    try {
      const match = await connectionService.getConnectionWithUser(userId);
      setConnectionData(match);
    } catch (err) {
      console.error('Failed to check connection status:', err);
    } finally {
      setConnectionLoading(false);
    }
  };

  useEffect(() => {
    fetchPublicProfile();
    if (isAuthenticated && currentUser && String(currentUser.id) !== String(userId)) {
      fetchConnectionStatus();
    }
  }, [userId, isAuthenticated, currentUser]);

  const handleConnectSuccess = (newConnection) => {
    setConnectionData({
      connection: newConnection,
      direction: 'sent',
    });
    setToastMessage(`Connection request sent to ${profileData?.user?.name || 'member'}!`);
    setTimeout(() => setToastMessage(''), 4500);
  };

  const handleCancelRequest = async () => {
    if (!connectionData?.connection?.id) return;
    setActionLoading(true);
    setActionError('');
    try {
      await connectionService.cancelConnection(connectionData.connection.id);
      setConnectionData(null);
      setToastMessage('Connection request cancelled.');
      setTimeout(() => setToastMessage(''), 4000);
    } catch (err) {
      console.error('Failed to cancel connection request:', err);
      setActionError(err.response?.data?.detail || 'Failed to cancel request.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAcceptRequest = async () => {
    if (!connectionData?.connection?.id) return;
    setActionLoading(true);
    setActionError('');
    try {
      const updated = await connectionService.acceptConnection(connectionData.connection.id);
      setConnectionData({
        connection: updated,
        direction: 'received',
      });
      setToastMessage(`Connected with ${profileData?.user?.name || 'member'}!`);
      setTimeout(() => setToastMessage(''), 4500);
    } catch (err) {
      console.error('Failed to accept connection:', err);
      setActionError(err.response?.data?.detail || 'Failed to accept connection request.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectRequest = async () => {
    if (!connectionData?.connection?.id) return;
    setActionLoading(true);
    setActionError('');
    try {
      const updated = await connectionService.rejectConnection(connectionData.connection.id);
      setConnectionData({
        connection: updated,
        direction: 'received',
      });
      setToastMessage('Connection request rejected.');
      setTimeout(() => setToastMessage(''), 4000);
    } catch (err) {
      console.error('Failed to reject connection:', err);
      setActionError(err.response?.data?.detail || 'Failed to reject connection request.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 min-h-[60vh]">
        <LoadingSpinner message="Loading member profile..." size="lg" />
      </div>
    );
  }

  if (error) {
    const isNotFound = error?.response?.status === 404;

    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full text-center space-y-4 glass-card border border-gray-200/80 p-8 rounded-2xl shadow-glass">
          <div className="w-16 h-16 rounded-full bg-peach-100 text-peach-700 flex items-center justify-center mx-auto">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <h2 className="text-xl font-display font-bold text-gray-900">
            {isNotFound ? 'User Not Found' : 'Unable to Load Profile'}
          </h2>
          <p className="text-sm text-gray-600">
            {isNotFound
              ? 'The requested community member profile does not exist or may currently be inactive.'
              : 'There was an issue connecting to the server. Please check your connection and try again.'}
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-100 border border-gray-200 transition-colors"
            >
              Go Back
            </button>
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-colors shadow-sm"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const user = profileData?.user || {};
  const profile = profileData?.profile || user?.profile || {};
  const offeredSkills = profileData?.offered_skills || [];
  const wantedSkills = profileData?.wanted_skills || [];

  const isOwnProfile = isAuthenticated && currentUser && String(currentUser.id) === String(user.id);

  return (
    <div className="flex-1 py-6 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="max-w-5xl mx-auto space-y-6">
        {actionError && (
          <div
            id="profile-action-error"
            className="rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 text-sm font-medium flex items-center justify-between"
          >
            <span>{actionError}</span>
            <button
              onClick={() => setActionError('')}
              className="text-red-500 hover:text-red-700 p-1 rounded-lg"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {toastMessage && (
          <div
            id="profile-action-toast"
            className="rounded-xl bg-peach-50 border border-peach-200 p-4 text-peach-900 flex items-center justify-between gap-3 shadow-sm animate-fade-in"
          >
            <div className="flex items-center space-x-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-peach-500 animate-ping" />
              <p className="text-sm font-semibold">{toastMessage}</p>
            </div>
            <button
              onClick={() => setToastMessage('')}
              className="text-peach-700 hover:text-peach-900 p-1 rounded-lg"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {isOwnProfile && (
          <div className="rounded-xl bg-peach-50/90 border border-peach-200 p-4 text-peach-900 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center space-x-3 text-center sm:text-left">
              <span className="flex-shrink-0 w-2.5 h-2.5 rounded-full bg-peach-500 animate-pulse"></span>
              <p className="text-sm font-medium">
                You are viewing your own public profile as others in the community see it.
              </p>
            </div>
            <Link
              to="/profile/edit"
              className="px-3.5 py-1.5 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold shadow-sm transition-colors flex-shrink-0"
            >
              Edit Your Profile
            </Link>
          </div>
        )}

        <div className="glass-card border border-gray-200/80 rounded-2xl p-6 sm:p-8 shadow-glass relative overflow-hidden">
          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <Avatar
              src={profile?.profile_photo_url}
              name={user?.name}
              size="xl"
              className="ring-4 ring-peach-100 shadow-md"
            />

            <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-gray-900 tracking-tight break-words">
                    {user?.name}
                  </h1>
                  <p className="text-sm text-gray-500 mt-0.5">Community Member</p>
                </div>

                {!isOwnProfile && (
                  <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5">
                    {!isAuthenticated ? (
                      <Link
                        to="/login"
                        id="profile-login-to-connect-btn"
                        className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-peach-500 text-white hover:bg-peach-600 transition-all text-sm font-semibold shadow-sm btn-green-glow"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                        <span>Sign in to Connect</span>
                      </Link>
                    ) : connectionLoading ? (
                      <span className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-gray-100 text-gray-600 text-xs font-medium border border-gray-200">
                        <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                        </svg>
                        <span>Checking status...</span>
                      </span>
                    ) : connectionData?.connection?.status === 'accepted' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                          <svg className="w-3.5 h-3.5 mr-1 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                          </svg>
                          Connected
                        </span>
                        <button
                          type="button"
                          id="profile-schedule-session-btn"
                          onClick={() => setIsScheduleModalOpen(true)}
                          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-peach-50 hover:bg-peach-100 text-peach-800 border border-peach-200 transition-all text-xs sm:text-sm font-semibold shadow-2xs"
                        >
                          <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                          <span>Schedule Session</span>
                        </button>
                        <button
                          type="button"
                          id="profile-contact-btn"
                          onClick={() => setIsContactModalOpen(true)}
                          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-peach-500 text-white hover:bg-peach-600 transition-all text-xs sm:text-sm font-semibold shadow-sm btn-green-glow"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                          </svg>
                          <span>Contact / Message</span>
                        </button>
                      </div>
                    ) : connectionData?.connection?.status === 'pending' && connectionData?.direction === 'sent' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          <svg className="w-3.5 h-3.5 mr-1 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Request Pending
                        </span>
                        <button
                          type="button"
                          id="profile-cancel-request-btn"
                          onClick={handleCancelRequest}
                          disabled={actionLoading}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-gray-700 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 transition-colors disabled:opacity-50"
                        >
                          {actionLoading ? 'Cancelling...' : 'Cancel Request'}
                        </button>
                      </div>
                    ) : connectionData?.connection?.status === 'pending' && connectionData?.direction === 'received' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          id="profile-accept-request-btn"
                          onClick={handleAcceptRequest}
                          disabled={actionLoading}
                          className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs sm:text-sm font-semibold transition-all shadow-sm btn-green-glow disabled:opacity-50"
                        >
                          {actionLoading ? 'Accepting...' : 'Accept Request'}
                        </button>
                        <button
                          type="button"
                          id="profile-reject-request-btn"
                          onClick={handleRejectRequest}
                          disabled={actionLoading}
                          className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 text-gray-700 hover:text-red-600 border border-gray-200 hover:border-red-200 text-xs sm:text-sm font-medium transition-colors disabled:opacity-50"
                        >
                          {actionLoading ? 'Rejecting...' : 'Reject'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        id="profile-connect-btn"
                        onClick={() => setIsConnectModalOpen(true)}
                        className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-peach-500 text-white hover:bg-peach-600 transition-all text-sm font-semibold shadow-sm btn-green-glow"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                        <span>Connect</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-2">
                {profile?.experience_level && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-peach-500 mr-1.5"></span>
                    {profile.experience_level}
                  </span>
                )}
                {profile?.location && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white text-gray-700 border border-gray-200">
                    <svg className="w-3.5 h-3.5 mr-1 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {profile.location}
                  </span>
                )}
                {user?.role && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white text-gray-600 border border-gray-200 capitalize">
                    {user.role}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <div className="glass-card border border-gray-200/80 rounded-2xl p-6 shadow-glass space-y-3">
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
                About Me
              </h2>
              {user?.bio || profile?.bio ? (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                  {profile?.bio || user?.bio}
                </p>
              ) : (
                <p className="text-xs text-gray-400 italic">No bio provided by this member.</p>
              )}
            </div>

            <div className="glass-card border border-gray-200/80 rounded-2xl p-6 shadow-glass space-y-3">
              <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Learning Goals
              </h2>
              {profile?.learning_goals ? (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                  {profile.learning_goals}
                </p>
              ) : (
                <p className="text-xs text-gray-400 italic">No specific learning goals shared yet.</p>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="glass-card border border-gray-200/80 rounded-2xl p-6 shadow-glass space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-display font-bold text-gray-900 tracking-tight flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-peach-500"></span>
                    Skills {user?.name?.split(' ')[0] || 'They'} Can Teach
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Skills this member is offering to teach or share
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                  {offeredSkills.length}
                </span>
              </div>

              {offeredSkills.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  {offeredSkills.map((sk) => (
                    <SkillBadge key={sk.id} skill={sk} type="offered" />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic py-4 text-center">
                  No skills listed for teaching yet.
                </p>
              )}
            </div>

            <div className="glass-card border border-gray-200/80 rounded-2xl p-6 shadow-glass space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-display font-bold text-gray-900 tracking-tight flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-peach-600"></span>
                    Skills {user?.name?.split(' ')[0] || 'They'} Want to Learn
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Topics and skills this member hopes to pick up
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                  {wantedSkills.length}
                </span>
              </div>

              {wantedSkills.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  {wantedSkills.map((sk) => (
                    <SkillBadge key={sk.id} skill={sk} type="wanted" />
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400 italic py-4 text-center">
                  No skills listed to learn yet.
                </p>
              )}
            </div>
          </div>
        </div>

        {connectionData?.connection?.status === 'pending' &&
          connectionData?.direction === 'received' &&
          connectionData?.connection?.message && (
            <div className="rounded-2xl bg-peach-50 border border-peach-200 p-4 sm:p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="p-2 rounded-xl bg-peach-100 text-peach-700 flex-shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </span>
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-peach-800">
                    Connection Request Note from {user?.name}
                  </h4>
                  <p className="text-sm text-gray-800 mt-1 italic leading-relaxed">
                    &ldquo;{connectionData.connection.message}&rdquo;
                  </p>
                </div>
              </div>
            </div>
          )}
      </div>

      <ConnectModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        targetUser={{
          id: user?.id,
          name: user?.name,
          profile_photo_url: profile?.profile_photo_url,
          bio: profile?.bio,
        }}
        onSuccess={handleConnectSuccess}
      />

      <ContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        contactUser={{
          id: user?.id,
          name: user?.name,
          email: user?.email,
          phone: profile?.phone || user?.phone,
          profile_photo_url: profile?.profile_photo_url,
          bio: profile?.bio || user?.bio,
          location: profile?.location,
        }}
        connectionDetails={connectionData?.connection}
      />

      <ScheduleSessionModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        partner={{
          id: user?.id,
          name: user?.name,
          email: user?.email,
          profile_photo_url: profile?.profile_photo_url,
        }}
        connectionId={connectionData?.connection?.id}
        onSuccess={() => {
          setToastMessage(`Learning session scheduled with ${user?.name || 'peer'}!`);
          setTimeout(() => setToastMessage(''), 4500);
        }}
      />
    </div>
  );
}
