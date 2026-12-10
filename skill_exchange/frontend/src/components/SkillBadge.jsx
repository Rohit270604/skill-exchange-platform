import React from 'react';

const PROFICIENCY_COLORS = {
  Beginner: 'bg-gray-100 text-gray-700 border-gray-200',
  Intermediate: 'bg-peach-100 text-peach-800 border-peach-200 font-semibold',
  Advanced: 'bg-peach-500 text-white border-peach-600 font-semibold',
  Expert: 'bg-peach-700 text-white border-peach-800 font-semibold',
};

export default function SkillBadge({
  skill,
  type = 'offered',
  onRemove,
  isRemoving = false,
  className = '',
}) {
  const isOffered =
    type === 'offered' ||
    type === 'known' ||
    skill?.skill_type === 'offered' ||
    skill?.skill_type === 'known';

  const levelColor =
    PROFICIENCY_COLORS[skill?.proficiency_level] || PROFICIENCY_COLORS.Intermediate;

  const handleRemove = (e) => {
    e.stopPropagation();
    if (onRemove && !isRemoving) {
      onRemove(skill);
    }
  };

  return (
    <div
      className={`group relative rounded-xl p-3.5 border transition-all duration-200 bg-white hover:bg-peach-50/50 ${
        isOffered
          ? 'border-peach-200 hover:border-peach-400'
          : 'border-peach-200 hover:border-peach-400'
      } shadow-sm hover:shadow flex flex-col justify-between ${className}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-bold text-gray-900 tracking-tight leading-snug truncate">
              {skill?.skill_name || skill?.name || 'Skill'}
            </h4>
            {(skill?.skill_category || skill?.category) && (
              <span className="text-[11px] font-medium text-gray-500 block mt-0.5 truncate">
                {skill?.skill_category || skill?.category}
              </span>
            )}
          </div>
          {onRemove && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={isRemoving}
              className="text-gray-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors opacity-90 sm:opacity-0 sm:group-hover:opacity-100 flex-shrink-0 disabled:opacity-50"
              title="Remove skill"
              aria-label={`Remove skill ${skill?.skill_name || skill?.name || ''}`}
            >
              {isRemoving ? (
                <svg className="animate-spin w-4 h-4 text-red-500" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </button>
          )}
        </div>

        {skill?.notes && (
          <p className="text-xs text-gray-700 italic mt-2 line-clamp-2 bg-[#f8f9fa] p-2 rounded-lg border border-gray-200">
            "{skill.notes}"
          </p>
        )}
      </div>

      <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs">
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${levelColor}`}
        >
          {skill?.proficiency_level || 'Intermediate'}
        </span>
        <span
          className={`text-[11px] font-semibold ${
            isOffered ? 'text-peach-700' : 'text-peach-600'
          }`}
        >
          {isOffered ? 'Can Teach' : 'Wants to Learn'}
        </span>
      </div>
    </div>
  );
}
