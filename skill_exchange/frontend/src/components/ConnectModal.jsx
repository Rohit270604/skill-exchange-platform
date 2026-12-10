import React, { useState, useEffect } from 'react';
import Avatar from './Avatar';
import connectionService from '../services/connectionService';

export default function ConnectModal({
  isOpen,
  onClose,
  targetUser,
  onSuccess,
  defaultMessage = '',
}) {
  const [message, setMessage] = useState(defaultMessage);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMessage(defaultMessage || '');
      setError('');
    }
  }, [isOpen, defaultMessage]);

  if (!isOpen || !targetUser) return null;

  const targetUserId = targetUser.user_id || targetUser.id;
  const targetName = targetUser.name || 'Member';
  const targetPhoto =
    targetUser.profile_photo_url ||
    targetUser.profile?.profile_photo_url ||
    targetUser.profile_information?.profile_photo_url;
  const targetBio = targetUser.bio || targetUser.profile?.bio;

  const quickPicks = [
    `Hi ${targetName}! I noticed your skills and would love to connect and exchange knowledge.`,
    `I'd love to learn from your experience and share what I know in return.`,
    `Looking forward to collaborating with you on skill swaps!`,
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const response = await connectionService.sendConnection({
        receiver_id: targetUserId,
        message: message.trim() || undefined,
      });

      if (onSuccess) {
        onSuccess(response);
      }
      onClose();
    } catch (err) {
      console.error('Failed to send connection request:', err);
      const detail = err.response?.data?.detail;
      if (typeof detail === 'string') {
        setError(detail);
      } else if (Array.isArray(detail)) {
        setError(detail.map((d) => d.msg || d).join(', '));
      } else {
        setError('Failed to send connection request. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="connect-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-modal-title"
        className="bg-white border border-gray-200 rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative animate-modal-in"
      >
        <div className="absolute top-0 right-0 w-48 h-48 bg-peach-500/10 rounded-full blur-3xl pointer-events-none -mr-12 -mt-12" />

        <div className="relative z-10 flex items-start justify-between pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <Avatar
              src={targetPhoto}
              name={targetName}
              size="md"
              className="ring-2 ring-peach-200"
            />
            <div>
              <h3 id="connect-modal-title" className="text-lg font-display font-bold text-gray-900 tracking-tight">
                Connect with {targetName}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Send a connection request to begin sharing skills and collaborating.
              </p>
            </div>
          </div>
          <button
            type="button"
            id="close-connect-modal-btn"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {targetBio && (
          <p className="relative z-10 mt-3 text-xs text-gray-700 italic line-clamp-2 bg-[#f8f9fa] p-2.5 rounded-xl border border-gray-200">
            &ldquo;{targetBio}&rdquo;
          </p>
        )}

        <form onSubmit={handleSubmit} className="relative z-10 mt-4 space-y-4">
          {error && (
            <div
              id="connect-modal-error"
              className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 font-medium flex items-start gap-2"
            >
              <svg className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-1.5">
              Quick Suggestions
            </label>
            <div className="flex flex-wrap gap-1.5">
              {quickPicks.map((pick, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setMessage(pick)}
                  className="text-left text-xs px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-peach-50 text-gray-700 hover:text-peach-700 border border-gray-200 hover:border-peach-300 transition-colors"
                >
                  {pick.length > 40 ? `${pick.slice(0, 40)}...` : pick}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="connect-message-input"
                className="block text-xs font-semibold text-gray-700 uppercase tracking-wider"
              >
                Personalized Note <span className="text-gray-400 font-normal normal-case">(optional)</span>
              </label>
              <span className={`text-xs ${message.length > 900 ? 'text-amber-600' : 'text-gray-400'}`}>
                {message.length} / 1000
              </span>
            </div>
            <textarea
              id="connect-message-input"
              rows="3"
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Introduce yourself and mention why you'd like to connect with ${targetName}...`}
              className="w-full bg-white border border-gray-300 rounded-xl p-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 transition-all shadow-2xs"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 border-t border-gray-100">
            <button
              type="button"
              id="connect-modal-cancel-btn"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-xl transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="connect-modal-submit-btn"
              disabled={isSubmitting}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 btn-green-glow rounded-xl transition-all shadow-sm active:scale-[0.98] disabled:opacity-60 flex items-center justify-center space-x-1.5"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Sending Request...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Send Connection Request</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
