import React, { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import adminService from '../../services/adminService';
import { SKILL_CATEGORIES } from '../../constants/skillCategories';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AdminSkills() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | inactive
  const [feedback, setFeedback] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);
  const [skillToDeactivate, setSkillToDeactivate] = useState(null);

  // Form states for Add / Edit
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Programming');
  const [formDescription, setFormDescription] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formError, setFormError] = useState('');

  const fetchSkills = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminService.getSkills({ limit: 400 });
      setSkills(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load skills:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to load master skill catalog.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSkills();
  }, [fetchSkills]);

  // Open Add Modal
  const openAddModal = () => {
    setFormName('');
    setFormCategory('Programming');
    setFormDescription('');
    setFormIsActive(true);
    setFormError('');
    setIsAddModalOpen(true);
  };

  // Open Edit Modal
  const openEditModal = (skill) => {
    setEditingSkill(skill);
    setFormName(skill.name || '');
    setFormCategory(skill.category || 'General');
    setFormDescription(skill.description || '');
    setFormIsActive(Boolean(skill.is_active));
    setFormError('');
  };

  // Handle Add Skill Submit
  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Skill name is required.');
      return;
    }

    try {
      setActionLoading(true);
      setFormError('');
      const newSkill = await adminService.createSkill({
        name: formName.trim(),
        category: formCategory.trim() || 'General',
        description: formDescription.trim() || undefined,
        is_active: formIsActive,
      });
      setFeedback({
        type: 'success',
        message: `Skill "${newSkill.name}" created successfully in catalog.`,
      });
      setIsAddModalOpen(false);
      fetchSkills();
    } catch (err) {
      console.error('Failed to create skill:', err);
      setFormError(err.response?.data?.detail || 'Failed to create skill.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Edit Skill Submit
  const handleEditSkill = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      setFormError('Skill name is required.');
      return;
    }

    try {
      setActionLoading(true);
      setFormError('');
      const updated = await adminService.updateSkill(editingSkill.id, {
        name: formName.trim(),
        category: formCategory.trim() || 'General',
        description: formDescription.trim() || undefined,
        is_active: formIsActive,
      });
      setFeedback({
        type: 'success',
        message: `Skill "${updated.name}" updated successfully.`,
      });
      setEditingSkill(null);
      fetchSkills();
    } catch (err) {
      console.error('Failed to update skill:', err);
      setFormError(err.response?.data?.detail || 'Failed to update skill.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Deactivate / Reactivate
  const handleToggleActive = async (skill) => {
    try {
      setActionLoading(true);
      if (skill.is_active) {
        // Deactivate via DELETE /api/admin/skills/{id}?deactivate_only=True
        await adminService.deleteOrDeactivateSkill(skill.id, true);
        setFeedback({
          type: 'success',
          message: `Skill "${skill.name}" has been deactivated.`,
        });
      } else {
        // Reactivate via PUT /api/admin/skills/{id}
        await adminService.updateSkill(skill.id, { is_active: true });
        setFeedback({
          type: 'success',
          message: `Skill "${skill.name}" has been reactivated.`,
        });
      }
      setSkillToDeactivate(null);
      fetchSkills();
    } catch (err) {
      console.error('Failed to toggle skill active status:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to change skill status.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Filter skills
  const filteredSkills = skills.filter((s) => {
    const matchesSearch =
      !search.trim() ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(search.toLowerCase()));

    const matchesCategory =
      selectedCategory === 'All' || s.category === selectedCategory;

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && s.is_active) ||
      (statusFilter === 'inactive' && !s.is_active);

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const activeCount = skills.filter((s) => s.is_active).length;
  const inactiveCount = skills.length - activeCount;

  return (
    <AdminLayout
      title="Skill Catalog Management"
      subtitle="Add new skills, modify taxonomy categories, and manage skill availability"
    >
      {/* Toast Feedback */}
      {feedback && (
        <div
          className={`mb-6 p-4 rounded-xl text-sm flex items-center justify-between border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          <div className="flex items-center space-x-2.5">
            {feedback.type === 'success' ? (
              <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-5 h-5 text-red-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded hover:bg-black/5"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Action & Stat Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center space-x-3 text-xs text-gray-500">
          <span className="px-2.5 py-1 rounded-md bg-white border border-gray-200 font-semibold text-gray-800">
            Total: {skills.length}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 font-semibold text-emerald-800">
            Active: {activeCount}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-gray-100 border border-gray-200 font-semibold text-gray-700">
            Deactivated: {inactiveCount}
          </span>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center space-x-2 px-4 py-2 bg-peach-600 hover:bg-peach-700 text-white text-sm font-semibold rounded-lg shadow-2xs transition-colors self-start sm:self-auto"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>Add New Skill</span>
        </button>
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6 shadow-2xs space-y-3 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <input
            type="text"
            placeholder="Search skills by name or keyword..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500"
          />
          <svg
            className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
            >
              &times;
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Dropdown */}
          <div className="flex items-center space-x-1.5 text-xs text-gray-600">
            <span>Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-hidden"
            >
              <option value="All">All Categories</option>
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Status Segment */}
          <div className="flex items-center space-x-1 border border-gray-200 bg-gray-50 p-1 rounded-lg text-xs font-medium">
            {['all', 'active', 'inactive'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-gray-900 shadow-2xs font-semibold'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Skills Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center">
            <LoadingSpinner message="Loading skills catalog..." size="md" />
          </div>
        ) : filteredSkills.length === 0 ? (
          <div className="py-16 text-center">
            <div className="w-12 h-12 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-gray-900">No skills match the criteria</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              Try adjusting your search query or category filters, or add a new skill to the catalog.
            </p>
            <button
              onClick={openAddModal}
              className="mt-4 px-3.5 py-2 text-xs font-semibold text-white bg-peach-600 rounded-lg hover:bg-peach-700"
            >
              Add New Skill
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50/75">
                <tr className="text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  <th className="py-3 px-4">Skill Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 hidden md:table-cell">Description</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredSkills.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50/60 transition-colors">
                    {/* Name */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-gray-900">{s.name}</div>
                      <div className="text-[11px] text-gray-400 font-mono">ID: #{s.id}</div>
                    </td>

                    {/* Category */}
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                        {s.category || 'General'}
                      </span>
                    </td>

                    {/* Description */}
                    <td className="py-3 px-4 hidden md:table-cell text-xs text-gray-600 max-w-xs truncate">
                      {s.description || <span className="text-gray-400 italic">No description provided</span>}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      {s.is_active ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          <span>Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
                          <span>Deactivated</span>
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {/* Edit Button */}
                        <button
                          onClick={() => openEditModal(s)}
                          className="px-2.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-md transition-colors"
                        >
                          Edit
                        </button>

                        {/* Deactivate / Activate Button */}
                        <button
                          onClick={() => setSkillToDeactivate(s)}
                          className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                            s.is_active
                              ? 'text-amber-700 bg-amber-50 border-amber-200 hover:bg-amber-100'
                              : 'text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {s.is_active ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        <div className="bg-white border-t border-gray-200 px-4 py-3 text-xs text-gray-500 flex items-center justify-between">
          <span>
            Showing <strong className="text-gray-800">{filteredSkills.length}</strong> of{' '}
            <strong className="text-gray-800">{skills.length}</strong> catalog skills
          </span>
          <span className="text-gray-400">Catalog master records</span>
        </div>
      </div>

      {/* =====================================================================
          ADD SKILL MODAL
      ====================================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-bold text-gray-900">Add New Master Skill</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                &times;
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddSkill} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Skill Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kotlin, Machine Learning, UI Design"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Category *
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500 bg-white"
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Short description of this skill or domain..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="skillActiveCheckbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded text-peach-600 focus:ring-peach-500"
                />
                <label htmlFor="skillActiveCheckbox" className="text-xs text-gray-700 font-medium">
                  Make available immediately in public catalog (Active)
                </label>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-peach-600 hover:bg-peach-700 rounded-lg shadow-2xs"
                >
                  {actionLoading ? 'Creating...' : 'Create Skill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          EDIT SKILL MODAL
      ====================================================================== */}
      {editingSkill && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 mb-4">
              <h3 className="text-lg font-bold text-gray-900">Edit Skill #{editingSkill.id}</h3>
              <button
                onClick={() => setEditingSkill(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                &times;
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
                {formError}
              </div>
            )}

            <form onSubmit={handleEditSkill} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Skill Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Category *
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500 bg-white"
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 focus:outline-hidden focus:ring-2 focus:ring-peach-500 focus:border-peach-500"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="editSkillActiveCheckbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded text-peach-600 focus:ring-peach-500"
                />
                <label htmlFor="editSkillActiveCheckbox" className="text-xs text-gray-700 font-medium">
                  Active (visible in public directory for all members)
                </label>
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setEditingSkill(null)}
                  className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-semibold text-white bg-peach-600 hover:bg-peach-700 rounded-lg shadow-2xs"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          DEACTIVATE / REACTIVATE CONFIRMATION MODAL
      ====================================================================== */}
      {skillToDeactivate && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
              skillToDeactivate.is_active ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
            }`}>
              {skillToDeactivate.is_active ? (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              )}
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-2">
              {skillToDeactivate.is_active
                ? `Deactivate "${skillToDeactivate.name}"?`
                : `Reactivate "${skillToDeactivate.name}"?`}
            </h3>

            <p className="text-xs text-gray-600 mb-6 leading-relaxed">
              {skillToDeactivate.is_active
                ? 'Deactivating hides this skill from catalog search and prevents new users from adding it. Existing user profiles with this skill will preserve their records.'
                : 'Reactivating restores this skill to the public directory so members can add it to their known and wanted skill profiles.'}
            </p>

            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={() => setSkillToDeactivate(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={() => handleToggleActive(skillToDeactivate)}
                disabled={actionLoading}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors ${
                  skillToDeactivate.is_active
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {actionLoading
                  ? 'Processing...'
                  : skillToDeactivate.is_active
                  ? 'Confirm Deactivation'
                  : 'Confirm Activation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

