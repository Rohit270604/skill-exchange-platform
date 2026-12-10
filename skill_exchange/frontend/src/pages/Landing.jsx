import React from 'react';
import { Link } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';

const FEATURES = [
  {
    title: 'Skill-Matched Discovery',
    description:
      'Add the skills you can teach and the skills you want to learn. Our recommendation engine ranks peers with complementary skills.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  },
  {
    title: 'Peer Connections & Contact',
    description:
      'Send personalized connection requests, track incoming and sent invitations, and share contact details once accepted.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    title: 'Live 1-on-1 Video Rooms',
    description:
      'Schedule learning sessions with connected peers and jump straight into integrated Jitsi Meet rooms with audio, video, and screen share.',
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ),
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Create your skill profile',
    description: 'Sign up and list both the skills you can teach and the topics you want to learn.',
  },
  {
    step: '02',
    title: 'Review matched peers',
    description: 'Browse ranked recommendations showing overlapping skills and similarity scores.',
  },
  {
    step: '03',
    title: 'Connect & learn live',
    description: 'Accept a connection, schedule a session, and collaborate inside a live video room.',
  },
];

export default function Landing() {
  return (
    <div className="flex-1 flex flex-col">
      {/* Hero Section */}
      <section className="relative pt-10 pb-12 sm:pt-20 sm:pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5 sm:space-y-6 animate-fade-in min-w-0">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-peach-100/90 border border-peach-200 text-peach-800 text-xs font-semibold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-peach-500 animate-pulse" />
              <span>Peer-to-Peer Skill Exchange Platform</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.25rem] font-display font-extrabold text-gray-900 tracking-tight leading-[1.14] break-words">
              Learn what you want by{' '}
              <span className="text-peach-600 relative inline-block">
                teaching what you know
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 bottom-1 h-2.5 bg-peach-200/70 -z-10 rounded-full"
                />
              </span>
              .
            </h1>

            <p className="text-sm sm:text-lg text-gray-600 max-w-2xl leading-relaxed">
              Connect with learners and mentors across programming, web development, databases, and AI. Discover skill-matched partners, exchange requests, and host 1-on-1 live video sessions.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                to="/register"
                className="min-h-[44px] px-6 py-3 rounded-xl text-sm sm:text-base font-semibold text-white bg-peach-500 hover:bg-peach-600 transition-all shadow-sm btn-green-glow active:scale-[0.98] inline-flex items-center justify-center space-x-2"
              >
                <span>Create Free Account</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </Link>
              <Link
                to="/login"
                className="min-h-[44px] px-6 py-3 rounded-xl text-sm sm:text-base font-semibold text-gray-800 hover:text-peach-700 bg-white/90 hover:bg-white border border-gray-200 hover:border-peach-300 transition-all shadow-2xs inline-flex items-center justify-center"
              >
                Sign In
              </Link>
            </div>
          </div>

          {/* Lightweight Decorative SaaS Preview Illustration */}
          <div className="lg:col-span-5 animate-fade-in" style={{ animationDelay: '0.08s' }}>
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-peach-500/15 via-peach-100/40 to-transparent blur-2xl pointer-events-none"
              />

              <div className="relative glass-card border border-gray-200/80 rounded-3xl p-6 shadow-glass space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-gray-100">
                  <div className="flex items-center space-x-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-peach-600 to-peach-500 text-white font-bold flex items-center justify-center shadow-sm">
                      SE
                    </div>
                    <div>
                      <div className="text-sm font-bold text-gray-900">Skill Match Preview</div>
                      <div className="text-xs text-gray-500">Cosine Similarity Matching</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-peach-100 text-peach-800 border border-peach-200">
                    Matched
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-peach-50/70 border border-peach-200/70">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-peach-700 mb-2">
                      Skills Offered & Wanted
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['Python', 'React', 'PostgreSQL', 'Machine Learning'].map((skill) => (
                        <span
                          key={skill}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-peach-800 border border-peach-200 shadow-2xs"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80">
                      <div className="text-xs font-semibold text-gray-500">Connections</div>
                      <div className="text-sm font-bold text-gray-900 mt-1">Accept & Message</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/90 border border-gray-200/80">
                      <div className="text-xs font-semibold text-gray-500">Video Sessions</div>
                      <div className="text-sm font-bold text-peach-700 mt-1">Jitsi Meet Ready</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-peach-700">
              Platform Capabilities
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-gray-900 mt-1.5 tracking-tight">
              Everything you need for collaborative peer learning
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="glass-card border border-gray-200/80 hover:border-peach-300 rounded-2xl p-6 shadow-glass hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 space-y-3"
              >
                <div className="w-11 h-11 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center">
                  {feat.icon}
                </div>
                <h3 className="text-lg font-display font-bold text-gray-900">{feat.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{feat.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto glass-card border border-gray-200/80 rounded-3xl p-6 sm:p-10 shadow-glass space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-peach-700">
                How It Works
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-gray-900 mt-1 tracking-tight">
                Start exchanging skills in three steps
              </h2>
            </div>
            <Link
              to="/register"
              className="text-sm font-semibold text-peach-700 hover:text-peach-800 inline-flex items-center space-x-1"
            >
              <span>Create your profile</span>
              <span>&rarr;</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white/90 border border-gray-200/80 rounded-2xl p-5 space-y-2.5 shadow-2xs"
              >
                <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-peach-100 text-peach-800 font-display font-bold text-xs border border-peach-200">
                  Step {item.step}
                </span>
                <h3 className="text-base font-display font-bold text-gray-900">{item.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-gray-200/80 bg-white/70 backdrop-blur-sm py-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo />
          <div className="flex items-center space-x-6 text-xs sm:text-sm text-gray-500">
            <Link to="/login" className="hover:text-peach-700 font-medium transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-peach-700 font-medium transition-colors">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
