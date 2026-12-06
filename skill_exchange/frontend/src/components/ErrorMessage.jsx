import React from 'react';

export default function ErrorMessage({ error, onRetry, className = '' }) {
  if (!error) return null;

  let message = 'An unexpected error occurred. Please try again.';
  if (typeof error === 'string') {
    message = error;
  } else if (error?.response?.data?.detail) {
    const detail = error.response.data.detail;
    if (typeof detail === 'string') {
      message = detail;
    } else if (Array.isArray(detail)) {
      message = detail.map((d) => d.msg || JSON.stringify(d)).join(', ');
    }
  } else if (error?.message) {
    message = error.message;
  }

  return (
    <div
      className={`rounded-xl bg-red-50 border border-red-200 p-4 text-red-800 shadow-sm flex items-start space-x-3 ${className}`}
      role="alert"
    >
      <div className="flex-shrink-0 text-red-500 mt-0.5">
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      </div>
      <div className="flex-1">
        <p className="text-sm font-medium leading-relaxed text-red-800">{message}</p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="mt-2 text-xs font-semibold text-red-600 hover:text-red-800 underline underline-offset-2 transition-colors"
          >
            Click here to try again
          </button>
        )}
      </div>
    </div>
  );
}
