import React, { useState, useEffect, useMemo } from 'react';
import SkillSearch from './SkillSearch';
import SkillCategoryFilter from './SkillCategoryFilter';
import skillService from '../services/skillService';
import { PROFICIENCY_LEVELS } from '../constants/skillCategories';

export default function SkillSelector({
  isOpen = true,
  onClose,
  onAddSkill,
  type = 'known', // 'known' | 'wanted'
  existingSkills = [],
  isModal = true,
}) {
  const isKnown = type === 'known' || type === 'offered';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [catalogSkills, setCatalogSkills] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [catalogError, setCatalogError] = useState(null);

  const [selectedSkill, setSelectedSkill] = useState(null);
  const [customSkillName, setCustomSkillName] = useState('');
  const [proficiencyLevel, setProficiencyLevel] = useState('Intermediate');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let isMounted = true;
    const fetchCatalog = async () => {
      setLoadingCatalog(true);
      setCatalogError(null);
      try {
        let skills;
        if (searchQuery.trim().length > 0) {
          skills = await skillService.searchSkills(searchQuery.trim());
          if (selectedCategory) {
            skills = skills.filter(
              (s) => (s.category || '').toLowerCase() === selectedCategory.toLowerCase()
            );
          }
        } else {
          skills = await skillService.browseSkills(selectedCategory || undefined, undefined);
        }
        if (isMounted) {
          setCatalogSkills(skills || []);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Failed to load skills catalog:', err);
          setCatalogError('Could not load skills list. You can still type a custom skill name.');
        }
      } finally {
        if (isMounted) setLoadingCatalog(false);
      }
    };

    const timer = setTimeout(() => {
      fetchCatalog();
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedCategory]);

  const existingMap = useMemo(() => {
    const idSet = new Set();
    const nameSet = new Set();
    existingSkills.forEach((s) => {
      if (s.skill_id) idSet.add(s.skill_id);
      if (s.id) idSet.add(s.id);
      const name = s.skill_name || s.name;
      if (name) nameSet.add(name.trim().toLowerCase());
    });
    return { idSet, nameSet };
  }, [existingSkills]);

  const handleSelectSkill = (skill) => {
    setSelectedSkill(skill);
    setCustomSkillName('');
    setErrorMsg('');
  };

  const handleChooseCustom = () => {
    if (!searchQuery.trim()) return;
    setSelectedSkill(null);
    setCustomSkillName(searchQuery.trim());
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedSkill && !customSkillName.trim()) {
      setErrorMsg('Please select a skill from the list or enter a custom skill name.');
      return;
    }

    const targetName = selectedSkill ? selectedSkill.name : customSkillName.trim();

    if (
      (selectedSkill && existingMap.idSet.has(selectedSkill.id)) ||
      existingMap.nameSet.has(targetName.toLowerCase())
    ) {
      setErrorMsg(`"${targetName}" is already added to your ${isKnown ? 'known' : 'wanted'} skills.`);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        skill_id: selectedSkill ? selectedSkill.id : undefined,
        skill_name: selectedSkill ? undefined : customSkillName.trim(),
        proficiency_level: proficiencyLevel,
        notes: notes.trim() || undefined,
      };

      await onAddSkill(payload);

      setSelectedSkill(null);
      setCustomSkillName('');
      setNotes('');
      setProficiencyLevel('Intermediate');
      if (onClose) onClose();
    } catch (err) {
      console.error('Error adding skill:', err);
      const message =
        err?.response?.data?.detail ||
        err?.message ||
        'Failed to add skill. Please try again.';
      setErrorMsg(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const accentColor = 'peach';
  const themeClasses = {
    badge: 'bg-peach-100 text-peach-800 border-peach-300 font-semibold',
    activeBtn: 'bg-peach-500 text-white hover:bg-peach-600 focus:ring-peach-500/20 shadow-sm',
    dot: 'bg-peach-500',
    selectedBorder: 'border-peach-400 bg-peach-50 text-peach-900 shadow-sm',
  };

  const content = (
    <div className="space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-gray-100">
        <div>
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${themeClasses.dot}`}></span>
            {isKnown ? 'Add Skill I Know (Can Teach)' : 'Add Skill I Want To Learn'}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {isKnown
              ? 'Select or create a skill you have proficiency in'
              : 'Select or create a skill you are seeking to learn'}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 text-xs flex items-center gap-2">
          <svg className="w-4 h-4 flex-shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
          1. Filter by Category
        </label>
        <SkillCategoryFilter
          selectedCategory={selectedCategory}
          onSelectCategory={(cat) => setSelectedCategory(cat)}
          color={accentColor}
        />
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
          2. Search or Pick a Skill
        </label>
        <SkillSearch
          value={searchQuery}
          onChange={(val) => setSearchQuery(val)}
          placeholder="Search by skill name (e.g. Python, React, SQL)..."
          color={accentColor}
          id="skill-selector-search"
        />

        <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-gray-200 bg-[#f8f9fa] p-2 space-y-1">
          {loadingCatalog ? (
            <div className="py-6 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
              <svg className="animate-spin w-4 h-4 text-peach-500" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              <span>Searching skills...</span>
            </div>
          ) : catalogSkills.length > 0 ? (
            catalogSkills.map((sk) => {
              const isSelected = selectedSkill?.id === sk.id;
              const isAlreadyAdded =
                existingMap.idSet.has(sk.id) || existingMap.nameSet.has(sk.name.toLowerCase());

              return (
                <button
                  key={sk.id}
                  type="button"
                  disabled={isAlreadyAdded}
                  onClick={() => handleSelectSkill(sk)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition-all ${
                    isSelected
                      ? themeClasses.selectedBorder
                      : isAlreadyAdded
                      ? 'opacity-50 cursor-not-allowed bg-gray-100 text-gray-400'
                      : 'hover:bg-white text-gray-700 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-gray-900 truncate">{sk.name}</span>
                    {sk.category && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white text-gray-600 border border-gray-200 truncate">
                        {sk.category}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isAlreadyAdded ? (
                      <span className="text-[10px] text-gray-400 font-medium italic">
                        Already added
                      </span>
                    ) : isSelected ? (
                      <span className="text-[10px] font-semibold text-peach-700">
                        ✓ Selected
                      </span>
                    ) : (
                      <span className="text-[10px] text-gray-400">Select</span>
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="py-5 text-center text-xs text-gray-500 space-y-1">
              <p>No catalog skills found matching "{searchQuery}".</p>
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={handleChooseCustom}
                  className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-peach-50 text-peach-700 hover:bg-peach-100 border border-peach-300 transition-all"
                >
                  <span>Use custom skill: <strong>"{searchQuery.trim()}"</strong></span>
                </button>
              )}
            </div>
          )}
        </div>

        {searchQuery.trim() &&
          !selectedSkill &&
          !catalogSkills.some((s) => s.name.toLowerCase() === searchQuery.trim().toLowerCase()) && (
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#f8f9fa] border border-gray-200 text-xs">
              <div className="text-gray-700">
                Custom Skill: <strong className="text-gray-900">"{searchQuery.trim()}"</strong>
              </div>
              <button
                type="button"
                onClick={handleChooseCustom}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                  customSkillName === searchQuery.trim()
                    ? themeClasses.activeBtn
                    : 'bg-white text-gray-700 hover:bg-gray-100 hover:text-gray-900 border border-gray-300'
                }`}
              >
                {customSkillName === searchQuery.trim() ? '✓ Selected as Custom' : 'Select Custom'}
              </button>
            </div>
          )}
      </div>

      {(selectedSkill || customSkillName) && (
        <div className="p-3 rounded-xl border flex items-center justify-between text-xs bg-peach-50 border-peach-200 text-peach-900">
          <div>
            <span className="text-[11px] uppercase tracking-wider block opacity-75 font-semibold text-peach-700">
              Selected Skill
            </span>
            <div className="text-sm font-bold text-gray-900 mt-0.5">
              {selectedSkill ? selectedSkill.name : customSkillName}
              {selectedSkill?.category && (
                <span className="ml-2 text-[11px] font-normal text-gray-600">
                  ({selectedSkill.category})
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedSkill(null);
              setCustomSkillName('');
            }}
            className="text-xs text-peach-700 hover:text-peach-900 underline ml-2 font-medium"
          >
            Change
          </button>
        </div>
      )}

      <div className="space-y-2">
        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
          3. Proficiency Level
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PROFICIENCY_LEVELS.map((level) => {
            const isSelected = proficiencyLevel === level.value;
            return (
              <button
                key={level.value}
                type="button"
                onClick={() => setProficiencyLevel(level.value)}
                className={`py-2 px-2.5 rounded-xl text-xs font-medium border text-center transition-all ${
                  isSelected
                    ? themeClasses.activeBtn
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                {level.value}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="skill-notes"
          className="block text-xs font-semibold text-gray-700 uppercase tracking-wider"
        >
          4. Notes / Context <span className="text-gray-400 font-normal lowercase">(optional)</span>
        </label>
        <textarea
          id="skill-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            isKnown
              ? 'e.g. 3+ years experience, built production microservices...'
              : 'e.g. Interested in learning GraphQL integration with Apollo...'
          }
          maxLength={500}
          className="w-full p-2.5 bg-white border border-gray-300 rounded-xl text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 shadow-sm"
        />
      </div>

      <div className="pt-3 border-t border-gray-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || (!selectedSkill && !customSkillName.trim())}
          className={`w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-white transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.01] ${themeClasses.activeBtn}`}
        >
          {submitting ? (
            <>
              <svg className="animate-spin w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              <span>Adding...</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Add to {isKnown ? 'Skills I Know' : 'Skills I Want To Learn'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  if (!isModal) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        {content}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div
        className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-7 shadow-2xl max-w-xl w-full max-h-[90dvh] overflow-y-auto relative"
        role="dialog"
        aria-modal="true"
      >
        {content}
      </div>
    </div>
  );
}
