import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Full name is required.';
    } else if (formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters.';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required.';
    } else {
      if (formData.password.length < 8) {
        newErrors.password = 'Password must be at least 8 characters.';
      } else if (!/[A-Z]/.test(formData.password)) {
        newErrors.password = 'Password must contain at least one uppercase letter.';
      } else if (!/[a-z]/.test(formData.password)) {
        newErrors.password = 'Password must contain at least one lowercase letter.';
      } else if (!/\d/.test(formData.password)) {
        newErrors.password = 'Password must contain at least one number.';
      }
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    return newErrors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) {
      setServerError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setLoading(true);
    try {
      await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || null,
        password: formData.password,
      });

      navigate('/login', {
        state: { message: 'Registration successful! You can now sign in with your credentials.' },
      });
    } catch (err) {
      if (err.response) {
        const detail = err.response.data?.detail;
        if (typeof detail === 'string') {
          setServerError(detail);
        } else if (Array.isArray(detail)) {
          setServerError(detail[0]?.msg || 'Validation failed. Please check your inputs.');
        } else {
          setServerError('Registration failed. Please check your information and try again.');
        }
      } else if (err.request) {
        setServerError('Cannot connect to server. Please verify backend is running on port 8000.');
      } else {
        setServerError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const renderEyeIcon = (visible) =>
    visible ? (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
      </svg>
    ) : (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </svg>
    );

  return (
    <div className="flex-1 flex items-center justify-center p-3 sm:p-6 lg:p-10">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-2xl sm:rounded-3xl overflow-hidden glass-card border border-gray-200/80 shadow-glass animate-fade-in">
        {/* Left Decorative Green Panel */}
        <div className="lg:col-span-5 relative bg-gradient-to-br from-peach-600 via-peach-500 to-peach-700 text-white p-5 sm:p-8 lg:p-10 flex flex-col justify-between overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          />
          <div
            aria-hidden="true"
            className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-2xl pointer-events-none"
          />

          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center space-x-2.5 bg-white/15 backdrop-blur-sm border border-white/25 rounded-xl px-3 py-1.5">
              <span className="w-6 h-6 rounded-lg bg-white text-peach-600 font-display font-extrabold text-sm flex items-center justify-center">
                S
              </span>
              <span className="text-sm font-display font-bold tracking-tight">Skill Exchange</span>
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight leading-snug">
                Start swapping skills with peers worldwide.
              </h2>
              <p className="text-sm text-peach-50/90 leading-relaxed">
                Create your account, add skills you know and want to learn, and collaborate in live 1-on-1 video sessions.
              </p>
            </div>
          </div>

          <div className="relative z-10 hidden sm:block pt-6 lg:pt-8 mt-6 lg:mt-8 border-t border-white/20 space-y-3 text-xs sm:text-sm text-peach-50">
            <div className="flex items-center space-x-2.5">
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span>Free peer-to-peer skill catalog & profiles</span>
            </div>
            <div className="flex items-center space-x-2.5">
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span>Built-in Jitsi Meet 1-on-1 video rooms</span>
            </div>
          </div>
        </div>

        {/* Right Registration Form Panel */}
        <div className="lg:col-span-7 bg-white/90 p-5 sm:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-6">
              <div className="lg:hidden mb-4">
                <BrandLogo />
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-extrabold text-gray-900 tracking-tight">
                Create an Account
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Join the Skill Exchange community in under a minute
              </p>
            </div>

            {serverError && (
              <div
                id="register-error-alert"
                className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start space-x-2.5 animate-fade-in"
                role="alert"
              >
                <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span className="font-medium">{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="name">
                  Full Name <span className="text-peach-600">*</span>
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Alice Johnson"
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-white border ${
                    errors.name ? 'border-red-500 ring-2 ring-red-500/15' : 'border-gray-300 hover:border-gray-400'
                  } text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 shadow-2xs transition-all`}
                />
                {errors.name && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.name}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="email">
                    Email Address <span className="text-peach-600">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="alice@example.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl bg-white border ${
                      errors.email ? 'border-red-500 ring-2 ring-red-500/15' : 'border-gray-300 hover:border-gray-400'
                    } text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 shadow-2xs transition-all`}
                  />
                  {errors.email && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.email}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="phone">
                    Phone <span className="text-[11px] text-gray-400 font-normal normal-case">(optional)</span>
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+1234567890"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-300 hover:border-gray-400 text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 shadow-2xs transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="password">
                  Password <span className="text-peach-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className={`w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white border ${
                      errors.password ? 'border-red-500 ring-2 ring-red-500/15' : 'border-gray-300 hover:border-gray-400'
                    } text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 shadow-2xs transition-all`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-gray-400 hover:text-peach-700 transition-colors"
                  >
                    {renderEyeIcon(showPassword)}
                  </button>
                </div>
                {errors.password && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.password}</p>}
                <p className="mt-1 text-xs text-gray-500">
                  Min 8 characters with 1 uppercase, 1 lowercase, and 1 number.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5" htmlFor="confirmPassword">
                  Confirm Password <span className="text-peach-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className={`w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-white border ${
                      errors.confirmPassword ? 'border-red-500 ring-2 ring-red-500/15' : 'border-gray-300 hover:border-gray-400'
                    } text-gray-900 placeholder-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-peach-500/20 focus:border-peach-500 shadow-2xs transition-all`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute inset-y-0 right-0 w-11 flex items-center justify-center text-gray-400 hover:text-peach-700 transition-colors"
                  >
                    {renderEyeIcon(showConfirmPassword)}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{errors.confirmPassword}</p>
                )}
              </div>

              <button
                id="register-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] mt-2 py-2.5 px-4 rounded-xl bg-peach-500 hover:bg-peach-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm transition-all shadow-sm btn-green-glow active:scale-[0.99] flex items-center justify-center space-x-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
                    </svg>
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-600">
              Already have an account?{' '}
              <Link to="/login" className="text-peach-700 font-semibold hover:text-peach-800 hover:underline">
                Sign in here
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
