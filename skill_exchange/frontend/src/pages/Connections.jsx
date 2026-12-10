import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import connectionService from '../services/connectionService';
import Avatar from '../components/Avatar';
import { SkeletonList } from '../components/SkeletonCard';
import ContactModal from '../components/ContactModal';
import ScheduleSessionModal from '../components/ScheduleSessionModal';

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function StatusPill({ status }) {
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 animate-pulse" />
        Pending
      </span>
    );
  }
  if (status === 'accepted') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
        <svg className="w-3 h-3 mr-1 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
        </svg>
        Accepted
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-800 border border-red-200">
        Declined
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
        Cancelled
      </span>
    );
  }
  return null;
}

function RequestCard({ req, type, onAccept, onReject, onCancel, onContact, onSchedule, isBusy }) {
  const isReceived = type === 'received';
  const partner = isReceived
    ? req.sender || { id: req.sender_id, name: req.sender_name || 'Member', email: req.sender_email }
    : req.receiver || { id: req.receiver_id, name: req.receiver_name || 'Member', email: req.receiver_email };

  const partnerId = isReceived ? req.sender_id : req.receiver_id;
  const partnerName = (isReceived ? req.sender_name : req.receiver_name) || partner.name || 'Member';
  const cardId = isReceived ? `received-request-${req.id}` : `sent-request-${req.id}`;
  const nameId = isReceived ? `received-sender-name-${req.id}` : `sent-receiver-name-${req.id}`;
  const profileLinkId = isReceived ? `view-sender-profile-${req.id}` : `view-receiver-profile-${req.id}`;
  const contactBtnId = isReceived ? `contact-received-${req.id}` : `contact-sent-${req.id}`;

  return (
    <div
      id={cardId}
      className="glass-card border border-gray-200/80 hover:border-peach-300 rounded-2xl p-5 sm:p-6 shadow-glass hover:shadow-md transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-5"
    >
      <div className="flex items-start gap-4 flex-1 min-w-0">
        <Link to={`/users/${partnerId}`} className="flex-shrink-0 group">
          <Avatar
            src={partner.profile_photo_url}
            name={partnerName}
            size="md"
            className="ring-2 ring-peach-100 group-hover:ring-peach-400 transition-all"
          />
        </Link>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/users/${partnerId}`}
              id={nameId}
              className="text-base font-display font-bold text-gray-900 hover:text-peach-700 transition-colors tracking-tight break-words min-w-0"
            >
              {partnerName}
            </Link>
            <StatusPill status={req.status} />
            <span className="text-xs text-gray-500 ml-auto md:ml-0">
              {formatDate(req.created_at)}
            </span>
          </div>

          {partner.bio && (
            <p className="text-xs text-gray-600 line-clamp-1">{partner.bio}</p>
          )}

          {req.message ? (
            <div className="bg-[#f8f9fa]/90 border border-gray-200/80 rounded-xl p-3 text-xs text-gray-700 italic leading-relaxed flex items-start gap-2">
              <svg className="w-4 h-4 text-peach-600 mt-0.5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
              <span>&ldquo;{req.message}&rdquo;</span>
            </div>
          ) : (
            <span className="text-xs text-gray-400 italic block">
              {isReceived ? 'No introductory message provided.' : 'No note was attached to this request.'}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 flex-shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-gray-200/70">
        <Link
          to={`/users/${partnerId}`}
          id={profileLinkId}
          className="px-3.5 py-2 text-xs font-semibold rounded-xl text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-200 shadow-2xs transition-colors"
        >
          View Profile
        </Link>

        {isReceived && req.status === 'pending' && (
          <>
            <button
              type="button"
              id={`accept-request-${req.id}`}
              onClick={() => onAccept(req.id, partnerName)}
              disabled={isBusy}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-peach-500 hover:bg-peach-600 text-white shadow-sm btn-green-glow active:scale-[0.98] transition-all disabled:opacity-50 flex items-center space-x-1.5"
            >
              {isBusy ? (
                <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              ) : (
                <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              )}
              <span>Accept</span>
            </button>
            <button
              type="button"
              id={`reject-request-${req.id}`}
              onClick={() => onReject(req.id, partnerName)}
              disabled={isBusy}
              className="px-3.5 py-2 text-xs font-medium rounded-xl text-gray-700 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 transition-colors disabled:opacity-50"
            >
              Reject
            </button>
          </>
        )}

        {!isReceived && req.status === 'pending' && (
          <button
            type="button"
            id={`cancel-request-${req.id}`}
            onClick={() => onCancel(req.id, partnerName)}
            disabled={isBusy}
            className="px-3.5 py-2 text-xs font-medium rounded-xl text-gray-700 hover:text-red-700 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 transition-colors disabled:opacity-50 flex items-center space-x-1.5"
          >
            {isBusy && (
              <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            )}
            <span>Cancel Request</span>
          </button>
        )}

        {req.status === 'accepted' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id={contactBtnId}
              onClick={() => onContact(partner, req)}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-peach-500 hover:bg-peach-600 text-white shadow-sm btn-green-glow transition-all flex items-center space-x-1.5"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>Contact</span>
            </button>
            <button
              type="button"
              id={`schedule-session-${req.id}`}
              onClick={() => onSchedule(req.id, partner)}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-peach-50 hover:bg-peach-100 text-peach-800 border border-peach-200 shadow-2xs transition-all flex items-center space-x-1.5"
            >
              <svg className="w-3.5 h-3.5 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>Schedule Session</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function ConnectedCard({ req, partner, onContact, onSchedule }) {
  return (
    <div className="glass-card border border-gray-200/80 hover:border-peach-300 rounded-2xl p-5 shadow-glass hover:shadow-md transition-all duration-200 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <Avatar
          src={partner.profile_photo_url}
          name={partner.name}
          size="md"
          className="ring-2 ring-peach-100 shrink-0"
        />
        <div className="min-w-0">
          <Link
            to={`/users/${partner.id}`}
            className="text-sm font-display font-bold text-gray-900 hover:text-peach-700 transition-colors block truncate"
          >
            {partner.name}
          </Link>
          <span className="text-xs text-gray-500 block truncate">{partner.email}</span>
          <span className="inline-flex items-center text-[11px] text-peach-700 font-medium mt-1">
            Connected {formatDate(req.updated_at || req.created_at)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 sm:flex sm:flex-col gap-1.5 w-full sm:w-auto flex-shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-gray-200/70">
        <button
          type="button"
          id={`schedule-connected-${req.id}`}
          onClick={() => onSchedule(req.id, partner)}
          className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-peach-50 hover:bg-peach-100 text-peach-800 border border-peach-200 text-xs font-semibold shadow-2xs transition-colors flex items-center justify-center space-x-1"
        >
          <svg className="w-3.5 h-3.5 text-peach-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <span className="truncate">Session</span>
        </button>
        <button
          type="button"
          onClick={() => onContact(partner, req)}
          className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold shadow-sm btn-green-glow transition-all flex items-center justify-center space-x-1"
        >
          <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span>Contact</span>
        </button>
        <Link
          to={`/users/${partner.id}`}
          className="min-h-[38px] px-2.5 sm:px-3 py-1.5 flex items-center justify-center text-center rounded-xl bg-white hover:bg-gray-50 text-gray-700 hover:text-gray-900 text-xs sm:text-[11px] font-medium border border-gray-200 transition-colors"
        >
          Profile
        </Link>
      </div>
    </div>
  );
}

export default function Connections() {
  const [activeTab, setActiveTab] = useState('received');
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionLoadingMap, setActionLoadingMap] = useState({});

  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');

  const [selectedContactUser, setSelectedContactUser] = useState(null);
  const [selectedConnection, setSelectedConnection] = useState(null);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [scheduleConnectionId, setScheduleConnectionId] = useState(null);
  const [schedulePartner, setSchedulePartner] = useState(null);

  const handleOpenSchedule = (connId, partnerObj) => {
    setScheduleConnectionId(connId);
    setSchedulePartner(partnerObj);
    setScheduleModalOpen(true);
  };

  const showToast = (message, type = 'success') => {
    setToastMessage(message);
    setToastType(type);
    setTimeout(() => setToastMessage(''), 4500);
  };

  const fetchAllConnections = async () => {
    setLoading(true);
    setError(null);
    try {
      const [receivedData, sentData] = await Promise.all([
        connectionService.getReceivedConnections(),
        connectionService.getSentConnections(),
      ]);
      setReceivedRequests(Array.isArray(receivedData) ? receivedData : []);
      setSentRequests(Array.isArray(sentData) ? sentData : []);
    } catch (err) {
      console.error('Failed to load connections:', err);
      const detail =
        err.response?.data?.detail ||
        'Unable to load your connection requests. Please check your connection and try again.';
      setError(typeof detail === 'string' ? detail : 'Failed to fetch connection requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllConnections();
  }, []);

  const handleAccept = async (id, senderName) => {
    setActionLoadingMap((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await connectionService.acceptConnection(id);
      setReceivedRequests((prev) =>
        prev.map((req) => (req.id === id ? { ...req, ...updated, status: 'accepted' } : req))
      );
      showToast(`Accepted connection request from ${senderName || 'member'}!`);
    } catch (err) {
      console.error('Failed to accept connection:', err);
      const detail = err.response?.data?.detail || 'Failed to accept connection request.';
      showToast(detail, 'error');
    } finally {
      setActionLoadingMap((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleReject = async (id, senderName) => {
    setActionLoadingMap((prev) => ({ ...prev, [id]: true }));
    try {
      const updated = await connectionService.rejectConnection(id);
      setReceivedRequests((prev) =>
        prev.map((req) => (req.id === id ? { ...req, ...updated, status: 'rejected' } : req))
      );
      showToast(`Declined connection request from ${senderName || 'member'}.`);
    } catch (err) {
      console.error('Failed to reject connection:', err);
      const detail = err.response?.data?.detail || 'Failed to reject connection request.';
      showToast(detail, 'error');
    } finally {
      setActionLoadingMap((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleCancel = async (id, receiverName) => {
    setActionLoadingMap((prev) => ({ ...prev, [id]: true }));
    try {
      await connectionService.cancelConnection(id);
      setSentRequests((prev) =>
        prev.map((req) => (req.id === id ? { ...req, status: 'cancelled' } : req))
      );
      showToast(`Cancelled connection request to ${receiverName || 'member'}.`);
    } catch (err) {
      console.error('Failed to cancel connection:', err);
      const detail = err.response?.data?.detail || 'Failed to cancel request.';
      showToast(detail, 'error');
    } finally {
      setActionLoadingMap((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleOpenContact = (userObj, connObj) => {
    setSelectedContactUser(userObj);
    setSelectedConnection(connObj);
  };

  const filterByStatus = (list) => {
    if (statusFilter === 'all') return list;
    return list.filter((r) => r.status === statusFilter);
  };

  const filteredReceived = filterByStatus(receivedRequests);
  const filteredSent = filterByStatus(sentRequests);
  const acceptedReceived = receivedRequests.filter((r) => r.status === 'accepted');
  const acceptedSent = sentRequests.filter((r) => r.status === 'accepted');

  const pendingReceivedCount = receivedRequests.filter((r) => r.status === 'pending').length;
  const pendingSentCount = sentRequests.filter((r) => r.status === 'pending').length;
  const totalAcceptedCount = acceptedReceived.length + acceptedSent.length;

  return (
    <div className="flex-1 py-6 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="max-w-6xl mx-auto space-y-6">
        {toastMessage && (
          <div
            id="connections-toast"
            className={`rounded-xl px-4 py-3 text-sm font-semibold flex items-center justify-between gap-3 shadow-sm animate-fade-in ${
              toastType === 'error'
                ? 'bg-red-50 border border-red-200 text-red-800'
                : 'bg-peach-50 border border-peach-200 text-peach-900'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  toastType === 'error' ? 'bg-red-500' : 'bg-peach-500 animate-ping'
                }`}
              />
              <p>{toastMessage}</p>
            </div>
            <button
              onClick={() => setToastMessage('')}
              className="p-1 rounded-lg hover:bg-black/5 transition-colors"
              aria-label="Dismiss notification"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Header Banner */}
        <div className="glass-card border border-gray-200/80 rounded-2xl p-6 shadow-glass relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="relative z-10 space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </span>
              <h1 className="text-xl sm:text-2xl font-display font-extrabold text-gray-900 tracking-tight">
                Connection Requests
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-gray-600">
              Manage incoming invitations, track outgoing requests, and reach out to connected peers.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="refresh-connections-btn"
              onClick={fetchAllConnections}
              disabled={loading}
              className="min-h-[42px] inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white hover:bg-peach-50 text-gray-700 hover:text-peach-700 border border-gray-200 hover:border-peach-300 shadow-2xs transition-all disabled:opacity-50"
            >
              <svg
                className={`w-4 h-4 text-peach-600 ${loading ? 'animate-spin' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Refresh</span>
            </button>
            <Link
              to="/dashboard"
              className="min-h-[42px] inline-flex items-center space-x-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-peach-500 hover:bg-peach-600 text-white shadow-sm btn-green-glow transition-all"
            >
              <span>Explore Members</span>
            </Link>
          </div>
        </div>

        {/* Tabs & Status Filter */}
        <div className="glass-card border border-gray-200/80 rounded-2xl p-2 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap gap-1.5" aria-label="Tabs">
            <button
              type="button"
              id="tab-received-requests"
              onClick={() => {
                setActiveTab('received');
                setStatusFilter('all');
              }}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all flex items-center gap-2 ${
                activeTab === 'received'
                  ? 'bg-peach-100 text-peach-900 border border-peach-200 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <span>Received Requests</span>
              {pendingReceivedCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-peach-500 text-white">
                  {pendingReceivedCount}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                  {receivedRequests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              id="tab-sent-requests"
              onClick={() => {
                setActiveTab('sent');
                setStatusFilter('all');
              }}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all flex items-center gap-2 ${
                activeTab === 'sent'
                  ? 'bg-peach-100 text-peach-900 border border-peach-200 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <span>Sent Requests</span>
              {pendingSentCount > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {pendingSentCount}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                  {sentRequests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              id="tab-my-connections"
              onClick={() => {
                setActiveTab('connected');
                setStatusFilter('all');
              }}
              className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-all flex items-center gap-2 ${
                activeTab === 'connected'
                  ? 'bg-peach-100 text-peach-900 border border-peach-200 shadow-2xs'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <span>My Connections</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-peach-50 text-peach-800 border border-peach-200">
                {totalAcceptedCount}
              </span>
            </button>
          </nav>

          {activeTab !== 'connected' && (
            <div className="flex flex-wrap items-center gap-1.5 px-1">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mr-1">
                Filter:
              </span>
              {['all', 'pending', 'accepted', 'rejected'].map((st) => (
                <button
                  key={st}
                  type="button"
                  id={`filter-${activeTab}-${st}-btn`}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-all ${
                    statusFilter === st
                      ? 'bg-peach-500 text-white shadow-2xs'
                      : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 border border-gray-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div
            id="connections-error-banner"
            className="rounded-2xl bg-red-50 border border-red-200 p-6 text-center space-y-3"
          >
            <p className="text-sm font-semibold text-red-800">{error}</p>
            <button
              onClick={fetchAllConnections}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-red-600 hover:bg-red-500 transition-colors shadow-sm"
            >
              Try Again
            </button>
          </div>
        )}

        {loading && (
          <div id="connections-loading">
            <SkeletonList count={3} />
          </div>
        )}

        {!loading && !error && activeTab === 'received' && (
          <section id="received-requests-section" className="space-y-4">
            {filteredReceived.length === 0 ? (
              <div
                id="no-received-requests"
                className="glass-card border border-dashed border-gray-300 rounded-2xl p-8 text-center space-y-3 shadow-glass"
              >
                <div className="w-12 h-12 rounded-2xl bg-peach-100 text-peach-700 flex items-center justify-center mx-auto">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-gray-900">No Received Requests</h3>
                <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto">
                  {statusFilter === 'all'
                    ? "You haven't received any connection requests yet. Keep your profile updated so members can find you."
                    : `No received requests found with status "${statusFilter}".`}
                </p>
                <Link
                  to="/profile/edit"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-peach-700 bg-peach-50 hover:bg-peach-100 border border-peach-200 transition-colors"
                >
                  <span>Update Your Profile & Skills</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredReceived.map((req) => (
                  <RequestCard
                    key={req.id}
                    req={req}
                    type="received"
                    onAccept={handleAccept}
                    onReject={handleReject}
                    onContact={handleOpenContact}
                    onSchedule={handleOpenSchedule}
                    isBusy={!!actionLoadingMap[req.id]}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {!loading && !error && activeTab === 'sent' && (
          <section id="sent-requests-section" className="space-y-4">
            {filteredSent.length === 0 ? (
              <div
                id="no-sent-requests"
                className="glass-card border border-dashed border-gray-300 rounded-2xl p-8 text-center space-y-3 shadow-glass"
              >
                <div className="w-12 h-12 rounded-2xl bg-peach-100 text-peach-700 flex items-center justify-center mx-auto">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-gray-900">No Sent Requests</h3>
                <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto">
                  {statusFilter === 'all'
                    ? "You haven't sent any connection requests yet. Explore recommended members on your dashboard."
                    : `No sent requests found with status "${statusFilter}".`}
                </p>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-colors shadow-sm"
                >
                  <span>Explore Recommendations</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {filteredSent.map((req) => (
                  <RequestCard
                    key={req.id}
                    req={req}
                    type="sent"
                    onCancel={handleCancel}
                    onContact={handleOpenContact}
                    onSchedule={handleOpenSchedule}
                    isBusy={!!actionLoadingMap[req.id]}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {!loading && !error && activeTab === 'connected' && (
          <section id="my-connections-section" className="space-y-4">
            {totalAcceptedCount === 0 ? (
              <div
                id="no-accepted-connections"
                className="glass-card border border-dashed border-gray-300 rounded-2xl p-8 text-center space-y-3 shadow-glass"
              >
                <div className="w-12 h-12 rounded-2xl bg-peach-100 text-peach-700 flex items-center justify-center mx-auto">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <h3 className="text-base font-bold text-gray-900">No Connected Members Yet</h3>
                <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto">
                  When requests are accepted, your connected members appear here with direct contact and session scheduling.
                </p>
                <button
                  onClick={() => setActiveTab('received')}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-peach-700 bg-peach-50 hover:bg-peach-100 border border-peach-200 transition-colors"
                >
                  Check Pending Received Requests
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {acceptedReceived.map((req) => {
                  const partner = req.sender || {
                    id: req.sender_id,
                    name: req.sender_name || 'Member',
                    email: req.sender_email,
                  };
                  return (
                    <ConnectedCard
                      key={`recv-${req.id}`}
                      req={req}
                      partner={partner}
                      onContact={handleOpenContact}
                      onSchedule={handleOpenSchedule}
                    />
                  );
                })}

                {acceptedSent.map((req) => {
                  const partner = req.receiver || {
                    id: req.receiver_id,
                    name: req.receiver_name || 'Member',
                    email: req.receiver_email,
                  };
                  return (
                    <ConnectedCard
                      key={`sent-${req.id}`}
                      req={req}
                      partner={partner}
                      onContact={handleOpenContact}
                      onSchedule={handleOpenSchedule}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      <ContactModal
        isOpen={!!selectedContactUser}
        onClose={() => {
          setSelectedContactUser(null);
          setSelectedConnection(null);
        }}
        contactUser={selectedContactUser}
        connectionDetails={selectedConnection}
      />

      <ScheduleSessionModal
        isOpen={scheduleModalOpen}
        onClose={() => {
          setScheduleModalOpen(false);
          setScheduleConnectionId(null);
          setSchedulePartner(null);
        }}
        connectionId={scheduleConnectionId}
        partner={schedulePartner}
        onSuccess={() => {
          showToast('Live learning session scheduled successfully! Check your Sessions tab.');
        }}
      />
    </div>
  );
}
