import React from 'react';
import { Link } from 'react-router-dom';
import Avatar from './Avatar';

function getScoreTheme(score) {
  if (score >= 80) {
    return {
      badgeBg: 'bg-peach-100 text-peach-800 border-peach-300',
      progressBar: 'from-peach-600 to-peach-500',
    };
  }
  if (score >= 50) {
    return {
      badgeBg: 'bg-peach-50 text-peach-700 border-peach-200',
      progressBar: 'from-peach-500 to-peach-400',
    };
  }
  return {
    badgeBg: 'bg-gray-100 text-gray-700 border-gray-200',
    progressBar: 'from-gray-400 to-gray-500',
  };
}

export default function RecommendationCard({
  recommendation,
  onConnect,
  isConnecting = false,
  isConnected = false,
  connectionStatus = 'none',
}) {
  if (!recommendation) return null;

  const userId = recommendation.user_id || recommendation.id;
  const name = recommendation.name || 'Member';
  const experience =
    recommendation.experience_level ||
    recommendation.profile?.experience_level ||
    recommendation.profile_information?.experience_level ||
    'Community Member';
  const location =
    recommendation.location ||
    recommendation.profile?.location ||
    recommendation.profile_information?.location;
  const photoUrl =
    recommendation.profile_photo_url ||
    recommendation.profile?.profile_photo_url ||
    recommendation.profile_information?.profile_photo_url;
  const matchingSkills = recommendation.matching_skills || [];
  const learningMatchSkills = recommendation.learning_match?.skills || [];
  const isReciprocal = Boolean(recommendation.reciprocal_match && learningMatchSkills.length > 0);
  const hasMatchScore =
    recommendation.match_score !== undefined && recommendation.match_score !== null;
  const matchScore = recommendation.match_score ?? 0;
  const reason =
    recommendation.reason ||
    recommendation.recommendation_reason ||
    'Knows skills you want to learn.';

  const theme = getScoreTheme(matchScore);

  return (
    <div className="group relative glass-card border border-gray-200/80 hover:border-peach-400 rounded-2xl p-5 sm:p-6 shadow-glass hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 w-36 h-36 bg-peach-500/[0.06] rounded-full blur-2xl pointer-events-none group-hover:bg-peach-500/15 transition-colors"
      />

      <div className="relative z-10">
        <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Avatar
              src={photoUrl}
              name={name}
              size="md"
              className="ring-2 ring-peach-100 group-hover:ring-peach-400 transition-all flex-shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-base font-display font-bold text-gray-900 tracking-tight leading-snug break-words group-hover:text-peach-700 transition-colors">
                {name}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span className="text-[11px] font-semibold text-gray-700 bg-gray-100/90 px-2 py-0.5 rounded-md border border-gray-200/80">
                  {experience}
                </span>
                {location && (
                  <span className="text-xs text-gray-500 flex items-center gap-0.5 min-w-0 max-w-full">
                    <svg className="w-3 h-3 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    </svg>
                    <span className="truncate">{location}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {hasMatchScore && (
            <div className="flex flex-col items-end flex-shrink-0 gap-1">
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${theme.badgeBg}`}>
                Match: {matchScore}%
              </span>
              {isReciprocal && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-peach-500 text-white shadow-2xs">
                  Mutual Swap
                </span>
              )}
            </div>
          )}
        </div>

        {hasMatchScore && (
          <div className="mt-3 w-full bg-gray-100 rounded-full h-1.5 overflow-hidden border border-gray-200/70">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${theme.progressBar} transition-all duration-500`}
              style={{ width: `${Math.min(Math.max(matchScore, 5), 100)}%` }}
            />
          </div>
        )}

        <div className="mt-4 space-y-3">
          <div>
            <div className="flex items-center justify-between text-[11px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">
              <span>Can Teach You</span>
              <span className="text-peach-700 font-semibold normal-case">
                {matchingSkills.length} {matchingSkills.length === 1 ? 'skill' : 'skills'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {matchingSkills.map((skill, index) => (
                <span
                  key={index}
                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-peach-50 text-peach-800 border border-peach-200 shadow-2xs"
                >
                  <svg className="w-3 h-3 mr-1 text-peach-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                  {skill}
                </span>
              ))}
            </div>
          </div>

          {learningMatchSkills.length > 0 && (
            <div>
              <div className="text-[11px] text-gray-500 font-bold uppercase tracking-wider mb-1.5">
                Wants To Learn From You
              </div>
              <div className="flex flex-wrap gap-1.5">
                {learningMatchSkills.map((skill, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium bg-white text-gray-700 border border-gray-200"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 bg-[#f8f9fa]/90 border border-gray-200/80 rounded-xl p-3">
          <div className="flex items-start gap-2">
            <svg
              className="w-4 h-4 text-peach-600 mt-0.5 flex-shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-xs text-gray-700 leading-relaxed">{reason}</p>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <Link
          to={`/users/${userId}`}
          id={`recommendation-view-${userId}`}
          className="flex-1 min-h-[42px] inline-flex items-center justify-center text-center px-3.5 py-2 text-xs font-semibold text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl transition-all shadow-2xs"
        >
          View Profile
        </Link>

        {connectionStatus === 'accepted' ? (
          <span
            id={`recommendation-connect-${userId}`}
            className="flex-1 min-h-[42px] inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-peach-100 text-peach-800 border border-peach-300 shadow-2xs"
          >
            <svg className="w-3.5 h-3.5 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
            </svg>
            <span>Connected</span>
          </span>
        ) : (
          <button
            type="button"
            id={`recommendation-connect-${userId}`}
            onClick={() => onConnect && onConnect(recommendation)}
            disabled={isConnecting || isConnected || connectionStatus === 'pending'}
            className={`flex-1 min-h-[42px] inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all shadow-sm ${
              isConnected || connectionStatus === 'pending'
                ? 'bg-amber-50 text-amber-800 border border-amber-200 cursor-default'
                : 'bg-peach-500 hover:bg-peach-600 btn-green-glow active:scale-[0.98] text-white'
            } disabled:opacity-80`}
          >
            {isConnecting ? (
              <>
                <svg className="animate-spin w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Connecting...</span>
              </>
            ) : isConnected || connectionStatus === 'pending' ? (
              <>
                <svg className="w-3.5 h-3.5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Request Sent</span>
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                <span>Connect</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
