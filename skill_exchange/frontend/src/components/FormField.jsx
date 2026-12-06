import React from 'react';

export default function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  helperText,
  required = false,
  disabled = false,
  rows = 4,
  maxLength,
  children,
  className = '',
}) {
  const isTextarea = type === 'textarea';
  const isSelect = type === 'select';

  const baseInputStyles = `w-full rounded-xl bg-white border text-gray-900 text-sm px-3.5 py-2.5 transition-all duration-200 outline-none placeholder:text-gray-400 shadow-sm focus:bg-white ${
    error
      ? 'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
      : 'border-gray-300 focus:border-peach-500 focus:ring-2 focus:ring-peach-500/20 hover:border-gray-400'
  } ${disabled ? 'opacity-60 cursor-not-allowed bg-gray-100 text-gray-500' : ''}`;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
          {label} {required && <span className="text-peach-600">*</span>}
        </label>
        {maxLength && (
          <span className="text-[11px] text-gray-500 font-mono">
            {typeof value === 'string' ? value.length : 0}/{maxLength}
          </span>
        )}
      </div>

      {isTextarea ? (
        <textarea
          id={id}
          name={id}
          rows={rows}
          value={value || ''}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          className={`${baseInputStyles} resize-y`}
        />
      ) : isSelect ? (
        <select
          id={id}
          name={id}
          value={value || ''}
          onChange={onChange}
          disabled={disabled}
          className={`${baseInputStyles} cursor-pointer`}
        >
          {children}
        </select>
      ) : (
        <input
          id={id}
          name={id}
          type={type}
          value={value || ''}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          className={baseInputStyles}
        />
      )}

      {error ? (
        <p className="text-xs font-medium text-red-600 mt-1 flex items-center space-x-1">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <span>{error}</span>
        </p>
      ) : helperText ? (
        <p className="text-xs text-gray-500 mt-1">{helperText}</p>
      ) : null}
    </div>
  );
}
