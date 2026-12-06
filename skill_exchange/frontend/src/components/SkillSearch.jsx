import React, { useRef } from 'react';

export default function SkillSearch({
  value = '',
  onChange,
  onSearch,
  placeholder = 'Search skills...',
  className = '',
  disabled = false,
  autoFocus = false,
  id = 'skill-search-input',
  color = 'peach',
}) {
  const inputRef = useRef(null);

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (onChange) onChange(val);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (onSearch) onSearch(value);
    } else if (e.key === 'Escape') {
      if (onChange) onChange('');
    }
  };

  const handleClear = () => {
    if (onChange) onChange('');
    if (inputRef.current) inputRef.current.focus();
  };

  const focusRing = color === 'emerald'
    ? 'focus:ring-emerald-500/20 focus:border-emerald-600'
    : 'focus:ring-peach-500/20 focus:border-peach-600';

  return (
    <div className={`relative flex items-center w-full ${className}`}>
      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
      </div>

      <input
        ref={inputRef}
        id={id}
        type="text"
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        autoFocus={autoFocus}
        className={`w-full pl-10 pr-10 py-2 sm:py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:outline-none focus:ring-2 ${focusRing} disabled:opacity-50 disabled:cursor-not-allowed`}
      />

      {value && !disabled && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
          title="Clear search"
          aria-label="Clear search input"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
