import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import adminService from '../../services/adminService';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentUsers, setRecentUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    try {
      setError(null);
      const [statsData, usersData] = await Promise.all([
        adminService.getStatistics(),
        adminService.getUsers({ page: 1, limit: 5 }),
      ]);
      setStats(statsData);
      setRecentUsers(usersData.items || usersData.users || []);
    } catch (err) {
      console.error('Failed to load admin dashboard data:', err);
      setError(err.response?.data?.detail || 'Failed to load platform statistics. Please check your network.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  if (loading) {
    return (
      <AdminLayout title="System Overview" subtitle="Real-time platform metrics and activity">
        <div className="flex flex-col items-center justify-center min-h-[50vh]">
          <LoadingSpinner message="Fetching platform statistics..." size="lg" />
        </div>
      </AdminLayout>
    );
  }

  const totalUsers = stats?.total_users || 0;
  const activeUsers = stats?.active_users || 0;
  const blockedUsers = stats?.blocked_users || 0;
  const inactiveUsers = Math.max(0, totalUsers - activeUsers - blockedUsers);

  const activePercent = totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0;
  const blockedPercent = totalUsers > 0 ? Math.round((blockedUsers / totalUsers) * 100) : 0;
  const inactivePercent = totalUsers > 0 ? Math.round((inactiveUsers / totalUsers) * 100) : 0;

  const totalConnections = stats?.total_connections || 0;
  const pendingRequests = stats?.pending_connection_requests || 0;
  const acceptedConnections = stats?.accepted_connections || Math.max(0, totalConnections - pendingRequests);

  const acceptedPercent = totalConnections > 0 ? Math.round((acceptedConnections / totalConnections) * 100) : 0;
  const pendingPercent = totalConnections > 0 ? Math.round((pendingRequests / totalConnections) * 100) : 0;

  return (
    <AdminLayout
      title="Platform Dashboard"
      subtitle="Overview of user accounts, skill catalog, and networking activity"
    >
      {/* Top Banner Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center space-x-2.5">
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-peach-100 text-peach-800 border border-peach-200">
            <span className="w-1.5 h-1.5 mr-1.5 rounded-full bg-peach-500 animate-pulse"></span>
            System Live
          </span>
          <span className="text-xs text-gray-500 font-medium">Live Production Database</span>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 hover:text-peach-700 bg-white/90 hover:bg-peach-50 border border-gray-200 hover:border-peach-300 rounded-xl shadow-2xs transition-all"
        >
          <svg className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-peach-600' : 'text-peach-600'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>{refreshing ? 'Refreshing...' : 'Refresh Data'}</span>
        </button>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <svg className="w-5 h-5 text-red-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{error}</span>
          </div>
          <button onClick={fetchDashboardData} className="text-xs font-semibold underline hover:no-underline">
            Try again
          </button>
        </div>
      )}

      {/* 6 Key Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
        {/* Total Users */}
        <div className="glass-card rounded-2xl border border-gray-200/80 hover:border-peach-300 p-5 shadow-glass transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Total Users</span>
            <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-display font-extrabold text-gray-900">{stats?.total_users ?? 0}</span>
            <Link to="/admin/users" className="text-xs font-semibold text-peach-700 hover:text-peach-800">
              Manage &rarr;
            </Link>
          </div>
          <div className="mt-1.5 text-xs text-gray-500">Registered accounts on platform</div>
        </div>

        {/* Active Users */}
        <div className="glass-card rounded-2xl border border-gray-200/80 hover:border-peach-300 p-5 shadow-glass transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Active Users</span>
            <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-display font-extrabold text-peach-700">{stats?.active_users ?? 0}</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-peach-100 text-peach-800 border border-peach-200">
              {activePercent}% of total
            </span>
          </div>
          <div className="mt-1.5 text-xs text-gray-500">Unblocked & active community members</div>
        </div>

        {/* Blocked Users */}
        <div className="glass-card rounded-2xl border border-gray-200/80 hover:border-peach-300 p-5 shadow-glass transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Blocked Users</span>
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-200/70 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-display font-extrabold text-red-600">{stats?.blocked_users ?? 0}</span>
            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${blockedUsers > 0 ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-600'}`}>
              {blockedPercent}% of total
            </span>
          </div>
          <div className="mt-1.5 text-xs text-gray-500">Accounts suspended by administration</div>
        </div>

        {/* Total Skills */}
        <div className="glass-card rounded-2xl border border-gray-200/80 hover:border-peach-300 p-5 shadow-glass transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Total Skills</span>
            <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-display font-extrabold text-gray-900">{stats?.total_skills ?? 0}</span>
            <Link to="/admin/skills" className="text-xs font-semibold text-peach-700 hover:text-peach-800">
              Catalog &rarr;
            </Link>
          </div>
          <div className="mt-1.5 text-xs text-gray-500">Skills available in platform directory</div>
        </div>

        {/* Connections */}
        <div className="glass-card rounded-2xl border border-gray-200/80 hover:border-peach-300 p-5 shadow-glass transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Connections</span>
            <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 border border-peach-200/70 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-display font-extrabold text-peach-700">{stats?.total_connections ?? 0}</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-peach-100 text-peach-800 border border-peach-200">
              {acceptedConnections} accepted
            </span>
          </div>
          <div className="mt-1.5 text-xs text-gray-500">Peer networking connections established</div>
        </div>

        {/* Pending Requests */}
        <div className="glass-card rounded-2xl border border-gray-200/80 hover:border-peach-300 p-5 shadow-glass transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-wider">Pending Requests</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-3xl font-display font-extrabold text-amber-600">{stats?.pending_connection_requests ?? 0}</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
              Awaiting
            </span>
          </div>
          <div className="mt-1.5 text-xs text-gray-500">Connection proposals awaiting acceptance</div>
        </div>
      </div>

      {/* Visual Analytics & Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="glass-card rounded-2xl border border-gray-200/80 p-6 shadow-glass">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-gray-900">User Account Health</h2>
              <p className="text-xs text-gray-500">Distribution of active, blocked, and inactive members</p>
            </div>
            <span className="text-xs font-semibold text-gray-500">{totalUsers} Total</span>
          </div>

          <div className="h-3.5 w-full bg-gray-100 rounded-full overflow-hidden flex mb-4">
            <div
              style={{ width: `${activePercent}%` }}
              className="bg-peach-500 h-full transition-all duration-500"
              title={`Active: ${activeUsers} (${activePercent}%)`}
            />
            <div
              style={{ width: `${blockedPercent}%` }}
              className="bg-red-500 h-full transition-all duration-500"
              title={`Blocked: ${blockedUsers} (${blockedPercent}%)`}
            />
            <div
              style={{ width: `${inactivePercent}%` }}
              className="bg-gray-400 h-full transition-all duration-500"
              title={`Inactive: ${inactiveUsers} (${inactivePercent}%)`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-gray-100">
            <div className="flex items-center space-x-2">
              <span className="w-3 h-3 rounded-full bg-peach-500 shrink-0"></span>
              <div>
                <div className="text-xs font-bold text-gray-900">{activeUsers} ({activePercent}%)</div>
                <div className="text-[11px] text-gray-500">Active</div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-3 h-3 rounded-full bg-red-500 shrink-0"></span>
              <div>
                <div className="text-xs font-bold text-gray-900">{blockedUsers} ({blockedPercent}%)</div>
                <div className="text-[11px] text-gray-500">Blocked</div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-3 h-3 rounded-full bg-gray-400 shrink-0"></span>
              <div>
                <div className="text-xs font-bold text-gray-900">{inactiveUsers} ({inactivePercent}%)</div>
                <div className="text-[11px] text-gray-500">Inactive</div>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-gray-200/80 p-6 shadow-glass">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-gray-900">Connections Pipeline</h2>
              <p className="text-xs text-gray-500">Status of networking requests and mutual connections</p>
            </div>
            <span className="text-xs font-semibold text-gray-500">{totalConnections} Total Requests</span>
          </div>

          <div className="h-3.5 w-full bg-gray-100 rounded-full overflow-hidden flex mb-4">
            <div
              style={{ width: `${acceptedPercent}%` }}
              className="bg-peach-500 h-full transition-all duration-500"
              title={`Accepted: ${acceptedConnections} (${acceptedPercent}%)`}
            />
            <div
              style={{ width: `${pendingPercent}%` }}
              className="bg-amber-400 h-full transition-all duration-500"
              title={`Pending: ${pendingRequests} (${pendingPercent}%)`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-gray-100">
            <div className="flex items-center space-x-2">
              <span className="w-3 h-3 rounded-full bg-peach-500 shrink-0"></span>
              <div>
                <div className="text-xs font-bold text-gray-900">{acceptedConnections} Connected</div>
                <div className="text-[11px] text-gray-500">Accepted mutual connections</div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-3 h-3 rounded-full bg-amber-400 shrink-0"></span>
              <div>
                <div className="text-xs font-bold text-gray-900">{pendingRequests} Pending</div>
                <div className="text-[11px] text-gray-500">Awaiting recipient approval</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions & Recent Users */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card rounded-2xl border border-gray-200/80 p-6 shadow-glass lg:col-span-1">
          <h2 className="text-base font-display font-bold text-gray-900 mb-4">Admin Shortcuts</h2>
          <div className="space-y-3">
            <Link
              to="/admin/users"
              className="flex items-center justify-between p-3.5 rounded-xl bg-white/80 border border-gray-200/80 hover:border-peach-300 hover:bg-peach-50/60 transition-all group"
            >
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">Manage Users</div>
                  <div className="text-xs text-gray-500">Search, block, or delete members</div>
                </div>
              </div>
              <span className="text-gray-400 group-hover:text-peach-600">&rarr;</span>
            </Link>

            <Link
              to="/admin/skills"
              className="flex items-center justify-between p-3.5 rounded-xl bg-white/80 border border-gray-200/80 hover:border-peach-300 hover:bg-peach-50/60 transition-all group"
            >
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">Add or Edit Skills</div>
                  <div className="text-xs text-gray-500">Maintain the master catalog</div>
                </div>
              </div>
              <span className="text-gray-400 group-hover:text-peach-600">&rarr;</span>
            </Link>

            <Link
              to="/admin/reports"
              className="flex items-center justify-between p-3.5 rounded-xl bg-white/80 border border-gray-200/80 hover:border-peach-300 hover:bg-peach-50/60 transition-all group"
            >
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-peach-100 text-peach-700 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <div className="text-sm font-semibold text-gray-900">Generate Reports</div>
                  <div className="text-xs text-gray-500">Download CSV & JSON exports</div>
                </div>
              </div>
              <span className="text-gray-400 group-hover:text-peach-600">&rarr;</span>
            </Link>
          </div>
        </div>

        {/* Recent Registered Users Table Preview */}
        <div className="glass-card rounded-2xl border border-gray-200/80 p-6 shadow-glass lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-bold text-gray-900">Recently Registered Users</h2>
            <Link to="/admin/users" className="text-xs font-semibold text-peach-700 hover:text-peach-800">
              View All Users &rarr;
            </Link>
          </div>

          {recentUsers.length === 0 ? (
            <div className="text-center py-8 text-gray-400 text-sm">
              No users registered yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead>
                  <tr className="text-left text-xs font-bold text-gray-600 uppercase tracking-wider">
                    <th className="py-2.5 px-3">User</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {recentUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-peach-50/40 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-gray-900">{u.name}</div>
                        <div className="text-xs text-gray-500">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 text-xs font-semibold rounded-full capitalize ${
                          u.role === 'admin'
                            ? 'bg-peach-100 text-peach-800 border border-peach-200'
                            : 'bg-gray-100 text-gray-700 border border-gray-200'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {u.is_blocked ? (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                            Blocked
                          </span>
                        ) : u.is_active ? (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-peach-100 text-peach-800">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-700">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Link
                          to="/admin/users"
                          className="text-xs font-semibold text-peach-700 hover:text-peach-800"
                        >
                          Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
