import React, { useState } from 'react';
import Avatar from './Avatar';

export default function ContactModal({ isOpen, onClose, contactUser, connectionDetails }) {
  const [copiedField, setCopiedField] = useState(null);
  const [emailSubject, setEmailSubject] = useState('Skill Exchange Collaboration');
  const [emailBody, setEmailBody] = useState(
    `Hi ${contactUser?.name || 'there'},\n\nI'm glad we connected on Skill Exchange! I'd love to schedule some time to discuss our skills and how we can collaborate.\n\nBest regards!`
  );

  if (!isOpen || !contactUser) return null;

  const name = contactUser.name || 'Member';
  const email = contactUser.email;
  const phone = contactUser.phone;
  const photoUrl =
    contactUser.profile_photo_url ||
    contactUser.profile?.profile_photo_url ||
    contactUser.profile_information?.profile_photo_url;
  const bio = contactUser.bio || contactUser.profile?.bio;
  const location = contactUser.location || contactUser.profile?.location;

  const handleCopy = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => {
      setCopiedField(null);
    }, 2500);
  };

  const mailtoUrl = email
    ? `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(
        emailSubject
      )}&body=${encodeURIComponent(emailBody)}`
    : null;

  return (
    <div
      id="contact-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-modal-title"
        className="bg-white border border-gray-200 rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative animate-modal-in"
      >
        <div className="absolute top-0 right-0 w-48 h-48 bg-peach-500/10 rounded-full blur-3xl pointer-events-none -mr-12 -mt-12" />

        <div className="flex items-start justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar
              src={photoUrl}
              name={name}
              size="lg"
              className="ring-2 ring-peach-300 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 id="contact-modal-title" className="text-lg font-bold text-gray-900 tracking-tight break-words">
                  {name}
                </h3>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-300">
                  <svg className="w-3 h-3 mr-1 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                  Connected
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {location ? `Based in ${location}` : 'Skill Exchange Community Member'}
              </p>
            </div>
          </div>

          <button
            type="button"
            id="close-contact-modal-btn"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Close dialog"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {bio && (
          <p className="mt-3 text-xs text-gray-700 italic bg-[#f8f9fa] p-3 rounded-xl border border-gray-200">
            "{bio}"
          </p>
        )}

        <div className="mt-4 space-y-3">
          <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wider">
            Direct Contact Information
          </h4>

          <div className="bg-[#f8f9fa] border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-peach-100 text-peach-700 flex items-center justify-center flex-shrink-0 border border-peach-200">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-gray-500 block">Email Address</span>
                <span className="text-sm font-semibold text-gray-900 truncate block">
                  {email || 'No email provided'}
                </span>
              </div>
            </div>

            {email && (
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  id="copy-contact-email-btn"
                  onClick={() => handleCopy(email, 'email')}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 hover:text-gray-900 border border-gray-300 text-xs font-medium transition-colors shadow-sm"
                  title="Copy email to clipboard"
                >
                  {copiedField === 'email' ? 'Copied!' : 'Copy'}
                </button>
                <a
                  href={`mailto:${email}`}
                  id="open-mailto-btn"
                  className="px-3 py-1.5 rounded-lg bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold transition-colors shadow-sm"
                >
                  Mail
                </a>
              </div>
            )}
          </div>

          {phone ? (
            <div className="bg-[#f8f9fa] border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-peach-100 text-peach-700 flex items-center justify-center flex-shrink-0 border border-peach-200">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-gray-500 block">Phone Number</span>
                  <span className="text-sm font-semibold text-gray-900 truncate block">{phone}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  id="copy-contact-phone-btn"
                  onClick={() => handleCopy(phone, 'phone')}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 hover:text-gray-900 border border-gray-300 text-xs font-medium transition-colors shadow-sm"
                >
                  {copiedField === 'phone' ? 'Copied!' : 'Copy'}
                </button>
                <a
                  href={`tel:${phone}`}
                  className="px-3 py-1.5 rounded-lg bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold transition-colors shadow-sm"
                >
                  Call
                </a>
              </div>
            </div>
          ) : null}

          {email && (
            <div className="bg-[#f8f9fa] border border-gray-200 rounded-xl p-3.5 space-y-2.5">
              <span className="text-xs font-semibold text-gray-700 block">
                Quick Message Template
              </span>
              <div>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-peach-500 shadow-sm"
                />
              </div>
              <div>
                <textarea
                  rows="3"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Message body..."
                  className="w-full bg-white border border-gray-300 rounded-lg p-2.5 text-xs text-gray-900 focus:outline-none focus:ring-1 focus:ring-peach-500 shadow-sm"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopy(`${emailSubject}\n\n${emailBody}`, 'template')}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 text-xs font-medium border border-gray-300 shadow-sm transition-colors"
                >
                  {copiedField === 'template' ? 'Copied Message!' : 'Copy Message'}
                </button>
                <a
                  href={mailtoUrl}
                  className="px-3.5 py-1.5 rounded-lg bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold transition-colors shadow-sm flex items-center space-x-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Open Email Client</span>
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 pt-3 border-t border-gray-100 flex justify-end">
          <button
            type="button"
            id="contact-modal-done-btn"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2 text-xs sm:text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
