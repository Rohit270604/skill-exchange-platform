import React, { useState, useEffect } from 'react';
import Avatar from './Avatar';
import sessionService from '../services/sessionService';
import connectionService from '../services/connectionService';

export default function ScheduleSessionModal({
  isOpen,
  onClose,
  partner,
  connectionId,
  onSuccess,
}) {
  const [connections, setConnections] = useState([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState(connectionId || '');
  const [selectedPartner, setSelectedPartner] = useState(partner || null);

  const [title, setTitle] = useState('');
  const [skillName, setSkillName] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');

  const [loadingConnections, setLoadingConnections] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // If no partner/connection is passed in, fetch accepted connections to choose from
  useEffect(() => {
    if (isOpen) {
      if (partner) {
        setSelectedPartner(partner);
        setTitle(`1-on-1 Skill Session with ${partner.name || 'Peer'}`);
      } else {
        setTitle('1-on-1 Skill Learning Session');
      }

      if (connectionId) {
        setSelectedConnectionId(connectionId);
      } else if (!partner) {
        fetchAcceptedConnections();
      }

      // Default scheduled_at to tomorrow same time
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setMinutes(0);
      tomorrow.setSeconds(0);
      setScheduledAt(tomorrow.toISOString().slice(0, 16));
    } else {
      setError('');
      setIsSubmitting(false);
    }
  }, [isOpen, partner, connectionId]);

  const fetchAcceptedConnections = async () => {
    setLoadingConnections(true);
    try {
      const [sent, recv] = await Promise.all([
        connectionService.getSentConnections('accepted'),
        connectionService.getReceivedConnections('accepted'),
      ]);
      const all = [...(sent || []), ...(recv || [])];
      setConnections(all);
      if (all.length > 0 && !selectedConnectionId) {
        const first = all[0];
        setSelectedConnectionId(first.id);
        const p = first.partner || first.receiver || first.sender;
        setSelectedPartner(p);
      }
    } catch (err) {
      console.error('Failed to fetch connections for session scheduling:', err);
    } finally {
      setLoadingConnections(false);
    }
  };

  const handleConnectionChange = (e) => {
    const connId = Number(e.target.value);
    setSelectedConnectionId(connId);
    const found = connections.find((c) => c.id === connId);
    if (found) {
      const p = found.partner || found.receiver || found.sender;
      setSelectedPartner(p);
      setTitle(`1-on-1 Skill Session with ${p.name || 'Peer'}`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Session title is required.');
      return;
    }
    if (!skillName.trim()) {
      setError('Skill name is required.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const payload = {
        title: title.trim(),
        skill_name: skillName.trim(),
        description: description.trim() || undefined,
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
      };

      if (selectedConnectionId) {
        payload.connection_id = Number(selectedConnectionId);
      } else if (selectedPartner?.id) {
        payload.partner_id = Number(selectedPartner.id);
      } else {
        throw new Error('Please select a connection partner.');
      }

      const response = await sessionService.createSession(payload);
      if (onSuccess) {
        onSuccess(response);
      }
      onClose();
    } catch (err) {
      console.error('Failed to create session:', err);
      const detail = err.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : 'Failed to schedule learning session. Please verify connection status.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="schedule-session-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-session-title"
        className="bg-white border border-gray-200 rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative animate-modal-in"
      >
        <div className="absolute top-0 right-0 w-48 h-48 bg-peach-500/10 rounded-full blur-3xl pointer-events-none -mr-12 -mt-12" />

        <div className="flex items-start justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-peach-100 text-peach-700 flex items-center justify-center font-bold text-lg shadow-sm">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h3 id="schedule-session-title" className="text-lg font-bold text-gray-900 tracking-tight">
                Schedule Video Learning Session
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Set up a live 1-on-1 video call powered by Jitsi Meet.
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-schedule-modal-btn"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">✕</button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Partner Selector if no fixed partner */}
          {!partner && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                Select Connected Partner <span className="text-red-500">*</span>
              </label>
              {loadingConnections ? (
                <div className="text-xs text-gray-500 italic py-2">Loading accepted connections...</div>
              ) : connections.length === 0 ? (
                <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                  You need at least one accepted connection to schedule a video session.
                </p>
              ) : (
                <select
                  value={selectedConnectionId}
                  onChange={handleConnectionChange}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-peach-500 focus:border-transparent outline-none transition-all"
                  required
                >
                  {connections.map((c) => {
                    const p = c.partner || c.receiver || c.sender;
                    return (
                      <option key={c.id} value={c.id}>
                        {p?.name || 'Member'} ({p?.email})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          )}

          {/* Partner summary badge */}
          {selectedPartner && (
            <div className="flex items-center gap-3 p-3 bg-[#f8f9fa] border border-gray-200 rounded-xl">
              <Avatar
                src={selectedPartner.profile_photo_url || selectedPartner.profile?.profile_photo_url}
                name={selectedPartner.name || 'Peer'}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-gray-900 truncate">
                  {selectedPartner.name}
                </div>
                <div className="text-xs text-gray-500 truncate">
                  {selectedPartner.email || 'Connected Member'}
                </div>
              </div>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
                Connected
              </span>
            </div>
          )}

          {/* Session Title */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Session Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="session-title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Introduction to React Components"
              className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-peach-500 focus:border-transparent outline-none transition-all"
              required
            />
          </div>

          {/* Skill Name */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Skill Topic <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="session-skill-input"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="e.g. React, Python, Machine Learning, SQL"
              className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-peach-500 focus:border-transparent outline-none transition-all"
              required
            />
          </div>

          {/* Date & Time */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Scheduled Date & Time
            </label>
            <input
              type="datetime-local"
              id="session-scheduled-input"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-peach-500 focus:border-transparent outline-none transition-all"
            />
            <p className="text-xs text-gray-500 mt-1">
              When accepted, both of you can join this live session at the scheduled time.
            </p>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Agenda & Notes (Optional)
            </label>
            <textarea
              id="session-description-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Topics to discuss, prerequisites, or questions to prepare..."
              className="w-full px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-peach-500 focus:border-transparent outline-none transition-all"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="confirm-schedule-session-btn"
              disabled={isSubmitting || (!partner && connections.length === 0)}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl text-white bg-peach-500 hover:bg-peach-600 transition-all shadow-sm active:scale-[0.98] disabled:opacity-50 flex items-center justify-center space-x-1.5"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin w-4 h-4 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Scheduling...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span>Send Session Request</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
