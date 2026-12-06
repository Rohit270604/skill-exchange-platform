import React, { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import AdminLayout from '../../components/admin/AdminLayout';
import adminService from '../../services/adminService';
import LoadingSpinner from '../../components/LoadingSpinner';

const CATEGORY_COLORS = [
  '#4f46e5', // indigo
  '#06b6d4', // cyan
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#8b5cf6', // purple
  '#f97316', // orange
  '#64748b', // slate
];

export default function AdminReports() {
  // Report Datasets
  const [summary, setSummary] = useState(null);
  const [popularSkills, setPopularSkills] = useState([]);
  const [learningSkills, setLearningSkills] = useState([]);
  const [userGrowth, setUserGrowth] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [rawUsers, setRawUsers] = useState([]);
  const [rawSkills, setRawSkills] = useState([]);

  // Filter States
  const [growthDays, setGrowthDays] = useState(null); // null = all time, 30, 7
  const [popularLimit, setPopularLimit] = useState(10);
  const [learningLimit, setLearningLimit] = useState(10);
  const [activeTableTab, setActiveTableTab] = useState('popular'); // 'popular' | 'learning' | 'categories'

  // UI States
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [exportNotice, setExportNotice] = useState(null);

  const fetchReports = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      const [summaryRes, popularRes, learningRes, growthRes, categoryRes, usersRes, skillsRes] =
        await Promise.all([
          adminService.getReportsSummary().catch(() => adminService.getStatistics()),
          adminService.getPopularSkills({ limit: popularLimit }),
          adminService.getLearningSkills({ limit: learningLimit }),
          adminService.getUserGrowth({ days: growthDays }),
          adminService.getSkillsByCategory(),
          adminService.getUsers({ page: 1, limit: 100 }),
          adminService.getSkills({ limit: 500 }),
        ]);

      setSummary(summaryRes);
      setPopularSkills(Array.isArray(popularRes) ? popularRes : []);
      setLearningSkills(Array.isArray(learningRes) ? learningRes : []);
      setUserGrowth(Array.isArray(growthRes) ? growthRes : []);
      setCategoryData(Array.isArray(categoryRes) ? categoryRes : []);
      setRawUsers(usersRes?.items || usersRes?.users || []);
      setRawSkills(Array.isArray(skillsRes) ? skillsRes : []);
    } catch (err) {
      console.error('Failed to load reports data:', err);
      setError(err.response?.data?.detail || 'Failed to aggregate PostgreSQL reports data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [growthDays, popularLimit, learningLimit]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Derived KPIs
  const totalUsers = summary?.total_users || 0;
  const activeUsers = summary?.active_users || 0;
  const blockedUsers = summary?.blocked_users || 0;
  const totalSkills = summary?.total_skills || 0;
  const totalConnections = summary?.total_connections || 0;
  const pendingRequests = summary?.pending_connection_requests || 0;
  const acceptedConnections = summary?.accepted_connections || Math.max(0, totalConnections - pendingRequests);

  const activationRate = totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0;
  const acceptanceRate = totalConnections > 0 ? Math.round((acceptedConnections / totalConnections) * 100) : 0;

  // CSV Export Utilities
  const downloadCSV = (filename, csvContent) => {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExportNotice(`Successfully exported ${filename}`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  const exportUsersCSV = () => {
    if (rawUsers.length === 0) return;
    const headers = ['ID', 'Name', 'Email', 'Phone', 'Role', 'Status', 'Registered At'];
    const rows = rawUsers.map((u) => [
      u.id,
      `"${u.name?.replace(/"/g, '""') || ''}"`,
      `"${u.email?.replace(/"/g, '""') || ''}"`,
      `"${u.phone || ''}"`,
      u.role || 'user',
      u.is_blocked ? 'Blocked' : u.is_active ? 'Active' : 'Inactive',
      u.created_at || '',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadCSV(`skill_exchange_users_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
  };

  const exportSkillsCSV = () => {
    if (rawSkills.length === 0) return;
    const headers = ['ID', 'Skill Name', 'Category', 'Status', 'Description'];
    const rows = rawSkills.map((s) => [
      s.id,
      `"${s.name?.replace(/"/g, '""') || ''}"`,
      `"${s.category?.replace(/"/g, '""') || ''}"`,
      s.is_active ? 'Active' : 'Deactivated',
      `"${(s.description || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadCSV(`skill_exchange_skills_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
  };

  const exportMetricsJSON = () => {
    const data = {
      timestamp: new Date().toISOString(),
      summary,
      popular_skills: popularSkills,
      learning_skills: learningSkills,
      category_distribution: categoryData,
      user_growth: userGrowth,
      calculated_kpis: {
        user_activation_rate: `${activationRate}%`,
        connection_acceptance_rate: `${acceptanceRate}%`,
        total_connections: totalConnections,
        pending_requests: pendingRequests,
      },
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `admin_reports_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setExportNotice('Successfully exported admin_reports.json');
    setTimeout(() => setExportNotice(null), 4000);
  };

  if (loading) {
    return (
      <AdminLayout title="Reports & Analytics" subtitle="Live PostgreSQL analytics and platform insights">
        <div className="flex flex-col items-center justify-center min-h-[50vh]">
          <LoadingSpinner message="Aggregating platform metrics and reports..." size="lg" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Platform Reports & Analytics"
      subtitle="Visual analytics grounded in real PostgreSQL database queries"
    >
      {/* Toast Notice */}
      {exportNotice && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-2xs">
          <div className="flex items-center space-x-2.5">
            <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
            <span className="font-medium">{exportNotice}</span>
          </div>
          <button
            onClick={() => setExportNotice(null)}
            className="text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded hover:bg-black/5"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={() => fetchReports(false)}
            className="text-xs font-semibold underline hover:no-underline ml-4"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top Action Bar with Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            PostgreSQL Grounded Live Data
          </span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => fetchReports(true)}
            disabled={refreshing}
            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors shadow-2xs disabled:opacity-50"
          >
            <svg
              className={`w-3.5 h-3.5 mr-1.5 ${refreshing ? 'animate-spin text-indigo-600' : 'text-gray-500'}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            {refreshing ? 'Refreshing...' : 'Refresh Data'}
          </button>
          <button
            onClick={exportMetricsJSON}
            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors shadow-2xs"
          >
            Export Snapshot JSON
          </button>
        </div>
      </div>

      {/* Core KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* Total Connections */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total Connections</span>
            <span className="p-1.5 rounded-lg bg-teal-50 text-teal-600">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </span>
          </div>
          <div className="text-3xl font-extrabold text-teal-600 mt-2">{totalConnections}</div>
          <div className="mt-1 text-xs text-gray-500">
            {acceptedConnections} accepted ({acceptanceRate}%)
          </div>
        </div>

        {/* Pending Requests */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Pending Requests</span>
            <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </span>
          </div>
          <div className="text-3xl font-extrabold text-amber-600 mt-2">{pendingRequests}</div>
          <div className="mt-1 text-xs text-gray-500">
            Awaiting recipient decision
          </div>
        </div>

        {/* Active Users */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Active Community</span>
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </span>
          </div>
          <div className="text-3xl font-extrabold text-emerald-600 mt-2">{activeUsers}</div>
          <div className="mt-1 text-xs text-gray-500">
            Of {totalUsers} registered users ({activationRate}%)
          </div>
        </div>

        {/* Total Skills */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Catalog Skills</span>
            <span className="p-1.5 rounded-lg bg-purple-50 text-purple-600">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </span>
          </div>
          <div className="text-3xl font-extrabold text-purple-600 mt-2">{totalSkills}</div>
          <div className="mt-1 text-xs text-gray-500">
            Across {categoryData.length} active categories
          </div>
        </div>
      </div>

      {/* Primary Visualizations Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Chart 1: User Growth Over Time */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">User Growth Over Time</h2>
                <p className="text-xs text-gray-500">Daily registrations and cumulative community trajectory</p>
              </div>
              <div className="flex items-center bg-gray-100 p-0.5 rounded-lg text-xs font-medium">
                <button
                  onClick={() => setGrowthDays(7)}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    growthDays === 7 ? 'bg-white shadow-2xs text-indigo-700 font-bold' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  7D
                </button>
                <button
                  onClick={() => setGrowthDays(30)}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    growthDays === 30 ? 'bg-white shadow-2xs text-indigo-700 font-bold' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  30D
                </button>
                <button
                  onClick={() => setGrowthDays(null)}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    growthDays === null ? 'bg-white shadow-2xs text-indigo-700 font-bold' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  All Time
                </button>
              </div>
            </div>

            {userGrowth.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                No user growth data available.
              </div>
            ) : (
              <div className="w-full h-64 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={userGrowth} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="growthTotal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="growthNew" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '0.75rem',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    <Area
                      type="monotone"
                      dataKey="total_users"
                      name="Total Cumulative Users"
                      stroke="#4f46e5"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#growthTotal)"
                    />
                    <Area
                      type="monotone"
                      dataKey="new_users"
                      name="New Registrations"
                      stroke="#06b6d4"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#growthNew)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 mt-2">
            <span>Query: func.date(User.created_at) aggregated daily</span>
            <span>{userGrowth.length} date entries</span>
          </div>
        </div>

        {/* Chart 2: Users by Skill Category Donut */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">Users by Skill Category</h2>
                <p className="text-xs text-gray-500">Distribution of platform members across skill taxonomy domains</p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                Taxonomy Split
              </span>
            </div>

            {categoryData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                No category data available.
              </div>
            ) : (
              <div className="w-full h-64 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="user_count"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name, item) => [
                        `${value} users (${item?.payload?.percentage || 0}%)`,
                        item?.payload?.category || name,
                      ]}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '0.75rem',
                        border: '1px solid #e2e8f0',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend
                      layout="horizontal"
                      verticalAlign="bottom"
                      align="center"
                      wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 mt-2">
            <span>Outer Join user_skills with skills grouped by category</span>
            <span>{categoryData.length} active domains</span>
          </div>
        </div>
      </div>

      {/* Secondary Visualizations: Popular Skills vs Learning Demands */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Chart 3: Most Popular Skills (Offered/Known) */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">Most Popular Skills</h2>
                <p className="text-xs text-gray-500">Skills most offered and shared by community teachers</p>
              </div>
              <div className="flex items-center space-x-1 text-xs">
                <span className="text-gray-400">Limit:</span>
                <select
                  value={popularLimit}
                  onChange={(e) => setPopularLimit(Number(e.target.value))}
                  className="bg-gray-50 border border-gray-200 rounded px-1.5 py-0.5 text-xs text-gray-700"
                >
                  <option value={5}>Top 5</option>
                  <option value={10}>Top 10</option>
                  <option value={15}>Top 15</option>
                </select>
              </div>
            </div>

            {popularSkills.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                No offered skills data recorded yet.
              </div>
            ) : (
              <div className="w-full h-64 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={popularSkills}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      tick={{ fontSize: 11, fill: '#334155' }}
                      width={90}
                    />
                    <Tooltip
                      formatter={(val, name, item) => [
                        `${val} members (${item?.payload?.percentage || 0}%)`,
                        'Offered By',
                      ]}
                      labelFormatter={(label) => `Skill: ${label}`}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '0.75rem',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="user_count" name="Members Offering" fill="#3b82f6" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 mt-2">
            <span>Filter: skill_type IN ('offered', 'known')</span>
            <span>Top {popularSkills.length} skills listed</span>
          </div>
        </div>

        {/* Chart 4: Most Requested Learning Skills (Wanted) */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">Most Requested Learning Skills</h2>
                <p className="text-xs text-gray-500">Skills learners are seeking to acquire via exchanges</p>
              </div>
              <div className="flex items-center space-x-1 text-xs">
                <span className="text-gray-400">Limit:</span>
                <select
                  value={learningLimit}
                  onChange={(e) => setLearningLimit(Number(e.target.value))}
                  className="bg-gray-50 border border-gray-200 rounded px-1.5 py-0.5 text-xs text-gray-700"
                >
                  <option value={5}>Top 5</option>
                  <option value={10}>Top 10</option>
                  <option value={15}>Top 15</option>
                </select>
              </div>
            </div>

            {learningSkills.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-xs text-gray-400">
                No learning demand requests recorded yet.
              </div>
            ) : (
              <div className="w-full h-64 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={learningSkills}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      tick={{ fontSize: 11, fill: '#334155' }}
                      width={90}
                    />
                    <Tooltip
                      formatter={(val, name, item) => [
                        `${val} requests (${item?.payload?.percentage || 0}%)`,
                        'Wanted Requests',
                      ]}
                      labelFormatter={(label) => `Skill: ${label}`}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderRadius: '0.75rem',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="request_count" name="Learner Requests" fill="#f59e0b" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-400 mt-2">
            <span>Filter: skill_type = 'wanted'</span>
            <span>Top {learningSkills.length} learning targets</span>
          </div>
        </div>
      </div>

      {/* Tabbed Data Breakdown Tables */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs mb-8 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/75 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Detailed Report Breakdowns</h2>
            <p className="text-xs text-gray-500">Live PostgreSQL tabular aggregates</p>
          </div>
          <div className="flex items-center space-x-1 bg-white border border-gray-200 p-0.5 rounded-lg shadow-2xs text-xs">
            <button
              onClick={() => setActiveTableTab('popular')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTableTab === 'popular'
                  ? 'bg-indigo-600 text-white font-semibold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Popular Skills ({popularSkills.length})
            </button>
            <button
              onClick={() => setActiveTableTab('learning')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTableTab === 'learning'
                  ? 'bg-amber-600 text-white font-semibold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Learning Demands ({learningSkills.length})
            </button>
            <button
              onClick={() => setActiveTableTab('categories')}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                activeTableTab === 'categories'
                  ? 'bg-purple-600 text-white font-semibold'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Categories ({categoryData.length})
            </button>
          </div>
        </div>

        {/* Tab 1: Popular Skills Table */}
        {activeTableTab === 'popular' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Rank</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Skill Name</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Offered By</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {popularSkills.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                      No popular skills data recorded yet.
                    </td>
                  </tr>
                ) : (
                  popularSkills.map((skill, idx) => (
                    <tr key={skill.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 font-bold text-gray-400">#{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-gray-900">{skill.name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                          {skill.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-800">
                        {skill.user_count} {skill.user_count === 1 ? 'user' : 'users'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <div className="w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, skill.percentage || 0)}%` }}
                              className="bg-blue-600 h-full rounded-full"
                            />
                          </div>
                          <span className="text-gray-500 font-medium">{skill.percentage || 0}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Learning Demands Table */}
        {activeTableTab === 'learning' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Rank</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Skill Name</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Learner Requests</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Demand Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {learningSkills.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                      No learning requests recorded yet.
                    </td>
                  </tr>
                ) : (
                  learningSkills.map((skill, idx) => (
                    <tr key={skill.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 font-bold text-gray-400">#{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-gray-900">{skill.name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                          {skill.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-800">
                        {skill.request_count} {skill.request_count === 1 ? 'request' : 'requests'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <div className="w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, skill.percentage || 0)}%` }}
                              className="bg-amber-500 h-full rounded-full"
                            />
                          </div>
                          <span className="text-gray-500 font-medium">{skill.percentage || 0}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: Categories Table */}
        {activeTableTab === 'categories' && (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-xs">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Active Users</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">Catalog Skills</th>
                  <th className="px-4 py-3 text-left font-bold text-gray-500 uppercase tracking-wider">User Distribution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {categoryData.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-gray-400">
                      No category data recorded yet.
                    </td>
                  </tr>
                ) : (
                  categoryData.map((cat) => (
                    <tr key={cat.category} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3 font-semibold text-gray-900">{cat.category}</td>
                      <td className="px-4 py-3 font-bold text-gray-800">{cat.user_count}</td>
                      <td className="px-4 py-3 text-gray-600">{cat.skill_count}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center space-x-2">
                          <div className="w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, cat.percentage || 0)}%` }}
                              className="bg-purple-600 h-full rounded-full"
                            />
                          </div>
                          <span className="text-gray-500 font-medium">{cat.percentage || 0}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Export Section */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-2xs mb-8">
        <h2 className="text-base font-bold text-gray-900 mb-1">Export Data Reports</h2>
        <p className="text-xs text-gray-500 mb-6">
          Download datasets in CSV and JSON formats for audit, backup, or offline compliance reporting.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Export Users CSV */}
          <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/60 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-sm font-bold text-gray-900">Users Directory (CSV)</h3>
              <p className="text-xs text-gray-500 mt-1">
                Full list of users with IDs, emails, roles, phone numbers, and account statuses.
              </p>
            </div>
            <button
              onClick={exportUsersCSV}
              className="mt-4 w-full py-2 px-3 text-xs font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg transition-colors flex items-center justify-center space-x-1.5 shadow-2xs"
            >
              <span>Download Users CSV</span>
              <span>&darr;</span>
            </button>
          </div>

          {/* Export Skills CSV */}
          <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/60 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="text-sm font-bold text-gray-900">Skills Catalog (CSV)</h3>
              <p className="text-xs text-gray-500 mt-1">
                Master taxonomy records with category associations and active statuses.
              </p>
            </div>
            <button
              onClick={exportSkillsCSV}
              className="mt-4 w-full py-2 px-3 text-xs font-semibold text-purple-700 bg-white border border-purple-200 hover:bg-purple-50 rounded-lg transition-colors flex items-center justify-center space-x-1.5 shadow-2xs"
            >
              <span>Download Skills CSV</span>
              <span>&darr;</span>
            </button>
          </div>

          {/* Export Metrics JSON */}
          <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/60 flex flex-col justify-between">
            <div>
              <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center mb-3">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-sm font-bold text-gray-900">Platform Metrics (JSON)</h3>
              <p className="text-xs text-gray-500 mt-1">
                Complete system snapshot with calculated rates, timestamp, and audit metadata.
              </p>
            </div>
            <button
              onClick={exportMetricsJSON}
              className="mt-4 w-full py-2 px-3 text-xs font-semibold text-amber-700 bg-white border border-amber-200 hover:bg-amber-50 rounded-lg transition-colors flex items-center justify-center space-x-1.5 shadow-2xs"
            >
              <span>Download Snapshot JSON</span>
              <span>&darr;</span>
            </button>
          </div>
        </div>
      </div>

      {/* System Audit Information */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50/75 flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">System Information & Security Audit</h2>
          <span className="text-[11px] font-semibold text-gray-500">Live Backend Services</span>
        </div>
        <div className="divide-y divide-gray-100 text-xs">
          <div className="p-3.5 flex items-center justify-between">
            <span className="font-medium text-gray-600">Admin Endpoint Protection</span>
            <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              require_admin Guard Active (HTTP 401/403)
            </span>
          </div>
          <div className="p-3.5 flex items-center justify-between">
            <span className="font-medium text-gray-600">Password Encryption</span>
            <span className="font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
              Bcrypt Hashing (Never Exposed via API)
            </span>
          </div>
          <div className="p-3.5 flex items-center justify-between">
            <span className="font-medium text-gray-600">Database Engine</span>
            <span className="font-semibold text-gray-800">
              PostgreSQL / SQLAlchemy ORM with Connection Pooling
            </span>
          </div>
          <div className="p-3.5 flex items-center justify-between">
            <span className="font-medium text-gray-600">Report APIs Active</span>
            <span className="font-semibold text-gray-800">
              /api/admin/reports/popular-skills, /api/admin/reports/learning-skills, /api/admin/reports/user-growth
            </span>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
