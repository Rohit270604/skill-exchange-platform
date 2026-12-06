import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import profileService from '../services/profileService';
import Avatar from '../components/Avatar';
import SkillBadge from '../components/SkillBadge';
import SkillSelector from '../components/SkillSelector';
import SkillSearch from '../components/SkillSearch';
import SkillCategoryFilter from '../components/SkillCategoryFilter';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

export default function MyProfile() {
  const [profile, setProfile] = useState(null);
  const [offeredSkills, setOfferedSkills] = useState([]);
  const [wantedSkills, setWantedSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectorState, setSelectorState] = useState({
    isOpen: false,
    type: 'known',
  });

  const [knownSearch, setKnownSearch] = useState('');
  const [knownCategory, setKnownCategory] = useState('');

  const [wantedSearch, setWantedSearch] = useState('');
  const [wantedCategory, setWantedCategory] = useState('');

  const [skillToRemove, setSkillToRemove] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const fetchProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await profileService.getMyProfile();
      setProfile(data);
      setOfferedSkills(data?.offered_skills || []);
      setWantedSkills(data?.wanted_skills || []);
    } catch (err) {
      console.error('Failed to load profile:', err);
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const filteredOfferedSkills = useMemo(() => {
    return offeredSkills.filter((sk) => {
      const name = (sk.skill_name || sk.name || '').toLowerCase();
      const cat = (sk.skill_category || sk.category || '').toLowerCase();
      const matchesSearch = !knownSearch || name.includes(knownSearch.toLowerCase().trim());
      const matchesCategory =
        !knownCategory || cat === knownCategory.toLowerCase().trim();
      return matchesSearch && matchesCategory;
    });
  }, [offeredSkills, knownSearch, knownCategory]);

  const filteredWantedSkills = useMemo(() => {
    return wantedSkills.filter((sk) => {
      const name = (sk.skill_name || sk.name || '').toLowerCase();
      const cat = (sk.skill_category || sk.category || '').toLowerCase();
      const matchesSearch = !wantedSearch || name.includes(wantedSearch.toLowerCase().trim());
      const matchesCategory =
        !wantedCategory || cat === wantedCategory.toLowerCase().trim();
      return matchesSearch && matchesCategory;
    });
  }, [wantedSkills, wantedSearch, wantedCategory]);

  const handleOpenAddSkill = (type) => {
    setSelectorState({
      isOpen: true,
      type,
    });
  };

  const handleAddSkill = async (skillData) => {
    const isKnown = selectorState.type === 'known';
    if (isKnown) {
      const added = await profileService.addKnownSkill(skillData);
      setOfferedSkills((prev) => [added, ...prev]);
      showToast(`Added "${added.skill_name || skillData.skill_name || 'skill'}" to Skills You Know!`);
    } else {
      const added = await profileService.addWantedSkill(skillData);
      setWantedSkills((prev) => [added, ...prev]);
      showToast(`Added "${added.skill_name || skillData.skill_name || 'skill'}" to Skills You Want To Learn!`);
    }
  };

  const handleConfirmRemove = async () => {
    if (!skillToRemove) return;
    const { skill, type } = skillToRemove;
    const targetId = skill.skill_id || skill.id;
    const skillName = skill.skill_name || skill.name || 'Skill';
    const isKnown = type === 'known';

    setRemovingId(skill.id || targetId);
    try {
      if (isKnown) {
        await profileService.removeKnownSkill(targetId);
        setOfferedSkills((prev) =>
          prev.filter((s) => s.id !== skill.id && s.skill_id !== targetId)
        );
        showToast(`Removed "${skillName}" from your known skills.`);
      } else {
        await profileService.removeWantedSkill(targetId);
        setWantedSkills((prev) =>
          prev.filter((s) => s.id !== skill.id && s.skill_id !== targetId)
        );
        showToast(`Removed "${skillName}" from your wanted skills.`);
      }
      setSkillToRemove(null);
    } catch (err) {
      console.error('Failed to remove skill:', err);
      showToast(
        err?.response?.data?.detail || err?.message || 'Failed to remove skill.',
        'error'
      );
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 bg-[#f8f9fa] min-h-[60vh]">
        <LoadingSpinner message="Loading your profile details..." size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 bg-[#f8f9fa]">
        <div className="max-w-md w-full">
          <ErrorMessage error={error} onRetry={fetchProfile} />
        </div>
      </div>
    );
  }

  const profileDetails = profile?.profile || {};

  return (
    <div className="flex-1 bg-[#f8f9fa] py-8 px-4 sm:px-6 lg:px-8">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce-short">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border backdrop-blur-md ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-peach-50 border-peach-200 text-peach-800'
            }`}
          >
            {toast.type === 'error' ? (
              <svg className="w-5 h-5 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-peach-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            <span className="text-sm font-medium">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 text-gray-400 hover:text-gray-700"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <SkillSelector
        isOpen={selectorState.isOpen}
        onClose={() => setSelectorState((prev) => ({ ...prev, isOpen: false }))}
        onAddSkill={handleAddSkill}
        type={selectorState.type}
        existingSkills={selectorState.type === 'known' ? offeredSkills : wantedSkills}
        isModal={true}
      />

      {skillToRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="bg-white border border-gray-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-gray-900">Remove Skill?</h3>
              <p className="text-xs text-gray-600">
                Are you sure you want to remove{' '}
                <strong className="text-gray-900">
                  "{skillToRemove.skill.skill_name || skillToRemove.skill.name}"
                </strong>{' '}
                from your {skillToRemove.type === 'known' ? 'known skills (can teach)' : 'wanted skills (to learn)'}?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSkillToRemove(null)}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                id="confirm-remove-skill-btn"
                onClick={handleConfirmRemove}
                disabled={removingId !== null}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors flex items-center justify-center gap-1.5 shadow-sm"
              >
                {removingId !== null ? (
                  <>
                    <svg className="animate-spin w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>Removing...</span>
                  </>
                ) : (
                  <span>Yes, Remove</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-peach-500/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
          
          <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <Avatar
              src={profile?.profile_photo_url || profileDetails.profile_photo_url}
              name={profile?.name}
              size="xl"
              className="ring-4 ring-peach-200"
            />

            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                    {profile?.name}
                  </h1>
                  <p className="text-sm text-peach-700 font-semibold mt-0.5">{profile?.email}</p>
                </div>

                <div className="flex items-center justify-center sm:justify-end gap-2.5">
                  <Link
                    to="/profile/edit"
                    id="edit-profile-btn"
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-peach-500 text-white hover:bg-peach-600 transition-all text-sm font-semibold shadow-sm hover:scale-[1.02]"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      />
                    </svg>
                    <span>Edit Profile</span>
                  </Link>
                  {profile?.id && (
                    <Link
                      to={`/users/${profile.id}`}
                      id="view-public-profile-btn"
                      className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-gray-100 text-gray-700 hover:text-gray-900 hover:bg-gray-200 transition-colors text-sm font-medium border border-gray-200 shadow-sm"
                      title="View how others see your profile"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      <span className="hidden md:inline">Public View</span>
                    </Link>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-2">
                {(profile?.experience_level || profileDetails.experience_level) && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-peach-500 mr-1.5"></span>
                    {profile?.experience_level || profileDetails.experience_level}
                  </span>
                )}
                {(profile?.location || profileDetails.location) && (
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200">
                    <svg className="w-3.5 h-3.5 mr-1 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    {profile?.location || profileDetails.location}
                  </span>
                )}
                {profile?.role && (
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200 capitalize">
                    {profile.role}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-6">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
              <h2 className="text-xs font-bold text-gray-600 uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                Personal Details
              </h2>
              <div className="space-y-3.5 text-sm">
                <div>
                  <span className="text-xs text-gray-500 block">Full Name</span>
                  <p className="font-semibold text-gray-900 mt-0.5">{profile?.name}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-500 block">Email Address</span>
                  <p className="font-medium text-gray-700 mt-0.5 break-all">{profile?.email}</p>
                </div>
                <div>
                  <span className="text-xs text-gray-500 block">Contact / Phone</span>
                  <p className="font-medium text-gray-700 mt-0.5">
                    {profile?.phone || <span className="text-gray-400 italic">Not provided</span>}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-gray-500 block">Experience Level</span>
                  <p className="font-medium text-peach-700 mt-0.5">
                    {profile?.experience_level || profileDetails.experience_level || <span className="text-gray-400 italic">Not set</span>}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-gray-500 block">Location</span>
                  <p className="font-medium text-gray-700 mt-0.5">
                    {profile?.location || profileDetails.location || <span className="text-gray-400 italic">Not set</span>}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h2 className="text-xs font-bold text-gray-600 uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
                About / Bio
              </h2>
              {profile?.bio || profileDetails.bio ? (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {profile?.bio || profileDetails.bio}
                </p>
              ) : (
                <div className="text-center py-4 bg-[#f8f9fa] rounded-xl border border-gray-200">
                  <p className="text-xs text-gray-500">No bio added yet.</p>
                  <Link
                    to="/profile/edit"
                    className="text-xs text-peach-700 hover:text-peach-800 font-semibold mt-1 inline-block"
                  >
                    + Add a bio
                  </Link>
                </div>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
              <h2 className="text-xs font-bold text-gray-600 uppercase tracking-wider flex items-center gap-2">
                <svg className="w-4 h-4 text-peach-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Learning Goals
              </h2>
              {profile?.learning_goals || profileDetails.learning_goals ? (
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                  {profile?.learning_goals || profileDetails.learning_goals}
                </p>
              ) : (
                <div className="text-center py-4 bg-[#f8f9fa] rounded-xl border border-gray-200">
                  <p className="text-xs text-gray-500">No learning goals specified.</p>
                  <Link
                    to="/profile/edit"
                    className="text-xs text-peach-700 hover:text-peach-800 font-semibold mt-1 inline-block"
                  >
                    + Add learning goals
                  </Link>
                </div>
              )}
            </div>

          </div>

          <div className="md:col-span-2 space-y-6">
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 tracking-tight flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-peach-500"></span>
                    Skills I Know (Can Teach)
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Skills you can share with peers in exchange proposals
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-300">
                    {offeredSkills.length} {offeredSkills.length === 1 ? 'Skill' : 'Skills'}
                  </span>
                  <button
                    type="button"
                    id="add-known-skill-btn"
                    onClick={() => handleOpenAddSkill('known')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold shadow-sm transition-all hover:scale-[1.02]"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>+ Add Skill</span>
                  </button>
                </div>
              </div>

              {offeredSkills.length > 0 && (
                <div className="pt-2 space-y-2.5 border-t border-gray-100">
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <SkillSearch
                      value={knownSearch}
                      onChange={setKnownSearch}
                      placeholder="Search my known skills..."
                      color="peach"
                      id="search-my-known-skills"
                      className="flex-1"
                    />
                  </div>
                  <SkillCategoryFilter
                    selectedCategory={knownCategory}
                    onSelectCategory={setKnownCategory}
                    color="peach"
                  />
                </div>
              )}

              {offeredSkills.length > 0 ? (
                filteredOfferedSkills.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    {filteredOfferedSkills.map((sk) => (
                      <SkillBadge
                        key={sk.id}
                        skill={sk}
                        type="known"
                        onRemove={(s) => setSkillToRemove({ skill: s, type: 'known' })}
                        isRemoving={removingId === sk.id}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 bg-[#f8f9fa] rounded-xl border border-gray-200 p-4 space-y-1">
                    <p className="text-xs text-gray-600 font-medium">
                      No known skills match your current search or category filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setKnownSearch('');
                        setKnownCategory('');
                      }}
                      className="text-xs text-peach-700 hover:underline font-semibold"
                    >
                      Clear search & filter
                    </button>
                  </div>
                )
              ) : (
                <div className="text-center py-8 bg-[#f8f9fa] rounded-xl border border-dashed border-gray-300 p-6 space-y-3">
                  <div className="w-10 h-10 rounded-full bg-peach-100 text-peach-700 flex items-center justify-center mx-auto shadow-sm">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">You haven't added any skills to teach yet.</p>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    Add programming languages, frameworks, or tools you can teach fellow learners.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenAddSkill('known')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold shadow-sm transition-all"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>Add Your First Known Skill</span>
                  </button>
                </div>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-gray-900 tracking-tight flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-peach-500"></span>
                    Skills I Want to Learn
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Skills you are looking to acquire from fellow members
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-300">
                    {wantedSkills.length} {wantedSkills.length === 1 ? 'Skill' : 'Skills'}
                  </span>
                  <button
                    type="button"
                    id="add-wanted-skill-btn"
                    onClick={() => handleOpenAddSkill('wanted')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold shadow-sm transition-all hover:scale-[1.02]"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>+ Add Skill</span>
                  </button>
                </div>
              </div>

              {wantedSkills.length > 0 && (
                <div className="pt-2 space-y-2.5 border-t border-gray-100">
                  <div className="flex flex-col sm:flex-row items-center gap-2">
                    <SkillSearch
                      value={wantedSearch}
                      onChange={setWantedSearch}
                      placeholder="Search my wanted skills..."
                      color="peach"
                      id="search-my-wanted-skills"
                      className="flex-1"
                    />
                  </div>
                  <SkillCategoryFilter
                    selectedCategory={wantedCategory}
                    onSelectCategory={setWantedCategory}
                    color="peach"
                  />
                </div>
              )}

              {wantedSkills.length > 0 ? (
                filteredWantedSkills.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    {filteredWantedSkills.map((sk) => (
                      <SkillBadge
                        key={sk.id}
                        skill={sk}
                        type="wanted"
                        onRemove={(s) => setSkillToRemove({ skill: s, type: 'wanted' })}
                        isRemoving={removingId === sk.id}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 bg-[#f8f9fa] rounded-xl border border-gray-200 p-4 space-y-1">
                    <p className="text-xs text-gray-600 font-medium">
                      No wanted skills match your current search or category filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setWantedSearch('');
                        setWantedCategory('');
                      }}
                      className="text-xs text-peach-700 hover:underline font-semibold"
                    >
                      Clear search & filter
                    </button>
                  </div>
                )
              ) : (
                <div className="text-center py-8 bg-[#f8f9fa] rounded-xl border border-dashed border-gray-300 p-6 space-y-3">
                  <div className="w-10 h-10 rounded-full bg-peach-100 text-peach-700 flex items-center justify-center mx-auto shadow-sm">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                  </div>
                  <p className="text-sm font-semibold text-gray-900">No learning skills selected yet.</p>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    Tell the community what skills you want to learn to get matched with mentors and peers.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenAddSkill('wanted')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-peach-500 hover:bg-peach-600 text-white text-xs font-semibold shadow-sm transition-all"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>Add Your First Wanted Skill</span>
                  </button>
                </div>
              )}
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
