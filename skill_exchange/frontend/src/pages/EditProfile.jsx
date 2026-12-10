import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import profileService from '../services/profileService';
import FormField from '../components/FormField';
import Avatar from '../components/Avatar';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorMessage from '../components/ErrorMessage';

const EXPERIENCE_OPTIONS = [
  { value: '', label: 'Select your experience level' },
  { value: 'Beginner', label: 'Beginner (0-1 years)' },
  { value: 'Intermediate', label: 'Intermediate (1-3 years)' },
  { value: 'Advanced', label: 'Advanced (3-5 years)' },
  { value: 'Expert', label: 'Expert (5+ years)' },
];

export default function EditProfile() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    bio: '',
    experience_level: '',
    location: '',
    learning_goals: '',
    profile_photo_url: '',
  });

  const [initialLoading, setInitialLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    async function loadCurrentProfile() {
      try {
        const data = await profileService.getMyProfile();
        const p = data.profile || {};
        setFormData({
          name: data.name || '',
          phone: data.phone || '',
          bio: p.bio || data.bio || '',
          experience_level: p.experience_level || data.experience_level || '',
          location: p.location || data.location || '',
          learning_goals: p.learning_goals || data.learning_goals || '',
          profile_photo_url: p.profile_photo_url || data.profile_photo_url || '',
        });
      } catch (err) {
        console.error('Failed to load profile for editing:', err);
        setError(err);
      } finally {
        setInitialLoading(false);
      }
    }

    loadCurrentProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const errors = {};
    if (!formData.name || formData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters long.';
    }
    if (formData.name && formData.name.length > 100) {
      errors.name = 'Name cannot exceed 100 characters.';
    }
    if (formData.phone && formData.phone.length > 20) {
      errors.phone = 'Phone number cannot exceed 20 characters.';
    }
    if (formData.bio && formData.bio.length > 2000) {
      errors.bio = 'Bio cannot exceed 2000 characters.';
    }
    if (formData.location && formData.location.length > 100) {
      errors.location = 'Location cannot exceed 100 characters.';
    }
    if (formData.learning_goals && formData.learning_goals.length > 2000) {
      errors.learning_goals = 'Learning goals cannot exceed 2000 characters.';
    }
    if (formData.profile_photo_url && formData.profile_photo_url.length > 500) {
      errors.profile_photo_url = 'Image URL cannot exceed 500 characters.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim() || null,
        bio: formData.bio.trim() || null,
        experience_level: formData.experience_level || null,
        location: formData.location.trim() || null,
        learning_goals: formData.learning_goals.trim() || null,
        profile_photo_url: formData.profile_photo_url.trim() || null,
      };

      await profileService.updateMyProfile(payload);
      setSuccessMessage('Your profile has been successfully updated!');
      setTimeout(() => {
        navigate('/profile');
      }, 1200);
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (initialLoading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 min-h-[60vh]">
        <LoadingSpinner message="Loading your profile editor..." size="lg" />
      </div>
    );
  }

  return (
    <div className="flex-1 py-6 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link
              to="/profile"
              className="inline-flex items-center space-x-1.5 text-xs font-semibold text-gray-500 hover:text-peach-600 transition-colors uppercase tracking-wider"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
              <span>Back to My Profile</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-gray-900 tracking-tight mt-1">
              Edit Your Profile
            </h1>
            <p className="text-sm text-gray-600 mt-0.5">
              Keep your personal info, experience, and learning goals up-to-date.
            </p>
          </div>
        </div>

        {error && <ErrorMessage error={error} />}

        {successMessage && (
          <div className="rounded-xl bg-peach-50 border border-peach-200 p-4 text-peach-900 shadow-sm flex items-center space-x-3 animate-fade-in">
            <svg className="w-5 h-5 text-peach-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm font-medium">{successMessage}</p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="glass-card border border-gray-200/80 rounded-2xl p-6 sm:p-8 shadow-glass space-y-6"
        >
          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-[#f8f9fa]/90 border border-gray-200/80">
            <Avatar
              src={formData.profile_photo_url}
              name={formData.name || 'User'}
              size="lg"
              className="ring-2 ring-peach-200"
            />
            <div className="flex-1 text-center sm:text-left space-y-1">
              <h3 className="text-sm font-bold text-gray-900">Profile Photo Preview</h3>
              <p className="text-xs text-gray-500">
                Paste a public image URL below to update your avatar. If blank, initials will be used.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="name"
              label="Full Name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Alice Developer"
              required
              disabled={submitting}
              maxLength={100}
              error={fieldErrors.name}
              helperText="How other exchange members will see your name."
            />

            <FormField
              id="phone"
              label="Contact / Phone Number"
              value={formData.phone}
              onChange={handleChange}
              placeholder="e.g. +1 555-0199"
              disabled={submitting}
              maxLength={20}
              error={fieldErrors.phone}
              helperText="Optional phone or direct messaging contact."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              id="profile_photo_url"
              label="Profile Photo URL"
              value={formData.profile_photo_url}
              onChange={handleChange}
              placeholder="https://example.com/avatar.jpg"
              disabled={submitting}
              maxLength={500}
              error={fieldErrors.profile_photo_url}
              helperText="Direct image link (JPG, PNG, WebP)."
            />

            <FormField
              id="location"
              label="Location"
              value={formData.location}
              onChange={handleChange}
              placeholder="e.g. New York, NY / Remote"
              disabled={submitting}
              maxLength={100}
              error={fieldErrors.location}
              helperText="Helps connect with local or timezone-friendly peers."
            />
          </div>

          <FormField
            id="experience_level"
            label="Overall Experience Level"
            type="select"
            value={formData.experience_level}
            onChange={handleChange}
            disabled={submitting}
            error={fieldErrors.experience_level}
            helperText="General level across your skill sets."
          >
            {EXPERIENCE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-white text-gray-900">
                {opt.label}
              </option>
            ))}
          </FormField>

          <FormField
            id="bio"
            label="Bio / About You"
            type="textarea"
            rows={4}
            value={formData.bio}
            onChange={handleChange}
            placeholder="Tell fellow community members about your background, projects you love, and what excites you about skill exchange..."
            disabled={submitting}
            maxLength={2000}
            error={fieldErrors.bio}
            helperText="A welcoming summary of who you are and what you enjoy teaching."
          />

          <FormField
            id="learning_goals"
            label="Learning Goals"
            type="textarea"
            rows={3}
            value={formData.learning_goals}
            onChange={handleChange}
            placeholder="e.g. Master React performance optimization, learn fluent conversational Spanish, build my first mobile app..."
            disabled={submitting}
            maxLength={2000}
            error={fieldErrors.learning_goals}
            helperText="What you hope to learn through skill exchange proposals."
          />

          <div className="p-4 rounded-xl bg-peach-50/70 border border-peach-200/80 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-peach-100 text-peach-700 flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                </svg>
              </div>
              <div className="text-center sm:text-left">
                <h4 className="text-sm font-semibold text-gray-900">Manage Your Skills</h4>
                <p className="text-xs text-gray-600">Search, add, and remove your taught and wanted skills directly on your Profile page.</p>
              </div>
            </div>
            <Link
              to="/profile"
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-peach-700 hover:bg-peach-100 border border-peach-200 shadow-2xs transition-colors whitespace-nowrap"
            >
              Go to Skills &rarr;
            </Link>
          </div>

          <div className="pt-4 border-t border-gray-200/80 flex flex-col sm:flex-row items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              disabled={submitting}
              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-700 hover:text-gray-900 bg-white hover:bg-gray-100 border border-gray-200 transition-colors"
            >
              Cancel
            </button>

            <button
              type="submit"
              id="save-profile-btn"
              disabled={submitting}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-peach-500 hover:bg-peach-600 focus:ring-4 focus:ring-peach-500/20 shadow-sm btn-green-glow transition-all flex items-center justify-center space-x-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                  </svg>
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
