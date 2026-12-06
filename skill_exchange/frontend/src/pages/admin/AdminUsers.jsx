import React, { useState, useEffect, useCallback } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import adminService from '../../services/adminService';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';

export default function AdminUsers() {
  const { user: currentAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | active | blocked | inactive
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }

  // Modal states
  const [viewingUser, setViewingUser] = useState(null);
  const [userModalLoading, setUserModalLoading] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [userToBlock, setUserToBlock] = useState(null);

  // Fetch users list
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminService.getUsers({
        page,
        limit,
        search,
      });
      setUsers(data.items || data.users || []);
      setTotal(data.total || 0);
      setTotalPages(data.total_pages || 1);
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to load users list.',
      });
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Handle search submission or clear
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  // View User Details
  const handleViewUser = async (userId) => {
    try {
      setUserModalLoading(true);
      setViewingUser({ id: userId }); // temporary placeholder
      const detailedUser = await adminService.getUserById(userId);
      setViewingUser(detailedUser);
    } catch (err) {
      console.error('Failed to fetch user details:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to fetch user details.',
      });
      setViewingUser(null);
    } finally {
      setUserModalLoading(false);
    }
  };

  // Block / Unblock User
  const handleConfirmBlockToggle = async (targetUser) => {
    try {
      setActionLoading(true);
      if (targetUser.is_blocked) {
        await adminService.unblockUser(targetUser.id);
        setFeedback({
          type: 'success',
          message: `User ${targetUser.name} has been unblocked successfully.`,
        });
      } else {
        await adminService.blockUser(targetUser.id);
        setFeedback({
          type: 'success',
          message: `User ${targetUser.name} has been blocked successfully.`,
        });
      }
      setUserToBlock(null);
      if (viewingUser && viewingUser.id === targetUser.id) {
        setViewingUser((prev) => ({ ...prev, is_blocked: !targetUser.is_blocked }));
      }
      fetchUsers();
    } catch (err) {
      console.error('Failed to update user block status:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to update user status.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Delete User
  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    try {
      setActionLoading(true);
      await adminService.deleteUser(userToDelete.id);
      setFeedback({
        type: 'success',
        message: `User ${userToDelete.name} and related records were permanently deleted.`,
      });
      setUserToDelete(null);
      if (viewingUser?.id === userToDelete.id) {
        setViewingUser(null);
      }
      fetchUsers();
    } catch (err) {
      console.error('Failed to delete user:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.detail || 'Failed to delete user account.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Client-side filtering by status tab if desired
  const filteredUsers = users.filter((u) => {
    if (statusFilter === 'active') return u.is_active && !u.is_blocked;
    if (statusFilter === 'blocked') return u.is_blocked;
    if (statusFilter === 'inactive') return !u.is_active;
    return true;
  });

  return (
    <AdminLayout
      title="User Management"
      subtitle="Search, view profiles, manage access permissions, and remove accounts"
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

      {/* Search & Filter Toolbar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md flex items-center space-x-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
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
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                >
                  &times;
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-3.5 py-2 text-sm font-semibold text-white bg-peach-600 hover:bg-peach-700 rounded-lg shadow-2xs transition-colors shrink-0"
            >
              Search
            </button>
          </form>

          {/* Status Tabs */}
          <div className="flex items-center space-x-1 border border-gray-200 bg-gray-50 p-1 rounded-lg text-xs font-medium self-start sm:self-auto">
            {['all', 'active', 'blocked', 'inactive'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md capitalize transition-colors ${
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

        {search && (
          <div className="mt-3 text-xs text-gray-500 flex items-center space-x-2">
            <span>Showing results matching &ldquo;<strong>{search}</strong>&rdquo;</span>
            <button onClick={handleClearSearch} className="text-peach-600 hover:underline">
              Clear filter
            </button>
          </div>
        )}
      </div>

      {/* Users Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden mb-6">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center">
            <LoadingSpinner message="Loading user directory..." size="md" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center">
            <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-gray-900">No users found</h3>
            <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
              {search
                ? `No user accounts match the search "${search}". Try different terms.`
                : 'There are currently no users in this view category.'}
            </p>
            {search && (
              <button
                onClick={handleClearSearch}
                className="mt-3 px-3 py-1.5 text-xs font-semibold text-peach-700 bg-peach-50 rounded-lg hover:bg-peach-100"
              >
                Reset Search
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50/75">
                <tr className="text-left text-xs font-bold text-gray-700 uppercase tracking-wider">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 hidden md:table-cell">Phone</th>
                  <th className="py-3 px-4 hidden lg:table-cell">Joined</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredUsers.map((u) => {
                  const isCurrentAdmin = u.id === currentAdmin?.id;
                  return (
                    <tr key={u.id} className="hover:bg-gray-50/60 transition-colors">
                      {/* Name & Email with Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-peach-100 text-peach-700 font-bold flex items-center justify-center text-sm shrink-0 border border-peach-200">
                            {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-gray-900 truncate flex items-center space-x-1.5">
                              <span>{u.name}</span>
                              {isCurrentAdmin && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-500 truncate">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-full capitalize ${
                            u.role === 'admin'
                              ? 'bg-purple-100 text-purple-800 border border-purple-200'
                              : 'bg-blue-100 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        {u.is_blocked ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-red-100 text-red-800 border border-red-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                            <span>Blocked</span>
                          </span>
                        ) : u.is_active ? (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            <span>Active</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>
                            <span>Inactive</span>
                          </span>
                        )}
                      </td>

                      {/* Phone */}
                      <td className="py-3 px-4 hidden md:table-cell text-xs text-gray-600">
                        {u.phone || <span className="text-gray-400 italic">Not set</span>}
                      </td>

                      {/* Joined Date */}
                      <td className="py-3 px-4 hidden lg:table-cell text-xs text-gray-500">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString() : 'N/A'}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          {/* View */}
                          <button
                            onClick={() => handleViewUser(u.id)}
                            className="p-1.5 text-gray-600 hover:text-peach-700 hover:bg-peach-50 rounded-md transition-colors"
                            title="View User Details"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </button>

                          {/* Block / Unblock */}
                          <button
                            onClick={() => setUserToBlock(u)}
                            disabled={isCurrentAdmin}
                            className={`p-1.5 rounded-md transition-colors ${
                              isCurrentAdmin
                                ? 'text-gray-300 cursor-not-allowed'
                                : u.is_blocked
                                ? 'text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50'
                                : 'text-amber-600 hover:text-amber-800 hover:bg-amber-50'
                            }`}
                            title={
                              isCurrentAdmin
                                ? 'Cannot block yourself'
                                : u.is_blocked
                                ? 'Unblock User'
                                : 'Block User'
                            }
                          >
                            {u.is_blocked ? (
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                              </svg>
                            )}
                          </button>

                          {/* Delete */}
                          <button
                            onClick={() => setUserToDelete(u)}
                            disabled={isCurrentAdmin}
                            className={`p-1.5 rounded-md transition-colors ${
                              isCurrentAdmin
                                ? 'text-gray-300 cursor-not-allowed'
                                : 'text-red-500 hover:text-red-700 hover:bg-red-50'
                            }`}
                            title={isCurrentAdmin ? 'Cannot delete yourself' : 'Delete User Account'}
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="bg-white border-t border-gray-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-gray-500">
          <div>
            Showing <span className="font-semibold text-gray-800">{filteredUsers.length}</span> of{' '}
            <span className="font-semibold text-gray-800">{total}</span> total users
          </div>

          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1">
              <span>Per page:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="border border-gray-300 rounded px-1.5 py-1 text-xs bg-white focus:outline-hidden"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
              >
                Previous
              </button>
              <span className="px-2 font-medium text-gray-700">
                {page} / {totalPages || 1}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          VIEW USER DETAILS MODAL
      ====================================================================== */}
      {viewingUser && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden border border-gray-200 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-6 relative">
              <button
                onClick={() => setViewingUser(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="flex items-center space-x-4">
                <div className="w-14 h-14 rounded-full bg-peach-500 text-white font-bold text-xl flex items-center justify-center border-2 border-white/20">
                  {viewingUser.name ? viewingUser.name.charAt(0).toUpperCase() : 'U'}
                </div>
                <div>
                  <h3 className="text-xl font-bold">{viewingUser.name}</h3>
                  <div className="text-xs text-slate-300 mt-0.5">{viewingUser.email}</div>
                  <div className="flex items-center space-x-2 mt-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-peach-600 text-white">
                      {viewingUser.role}
                    </span>
                    {viewingUser.is_blocked ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                        Blocked
                      </span>
                    ) : viewingUser.is_active ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-gray-600 text-white">
                        Inactive
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {userModalLoading ? (
                <div className="py-8 text-center">
                  <LoadingSpinner message="Fetching user details..." size="md" />
                </div>
              ) : (
                <>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase">Bio</label>
                    <p className="text-sm text-gray-800 mt-1 bg-gray-50 p-3 rounded-lg border border-gray-100">
                      {viewingUser.bio || 'No bio provided.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs font-bold text-gray-500 uppercase block">Phone</span>
                      <span className="text-gray-900">{viewingUser.phone || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-500 uppercase block">User ID</span>
                      <span className="text-gray-900 font-mono text-xs">#{viewingUser.id}</span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-500 uppercase block">Experience Level</span>
                      <span className="text-gray-900">{viewingUser.profile?.experience_level || 'Intermediate'}</span>
                    </div>
                    <div>
                      <span className="text-xs font-bold text-gray-500 uppercase block">Location</span>
                      <span className="text-gray-900">{viewingUser.profile?.location || 'Not set'}</span>
                    </div>
                  </div>

                  {viewingUser.profile?.learning_goals && (
                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase">Learning Goals</label>
                      <p className="text-sm text-gray-700 mt-1 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                        {viewingUser.profile.learning_goals}
                      </p>
                    </div>
                  )}

                  <div className="pt-3 border-t border-gray-100 text-xs text-gray-400 flex items-center justify-between">
                    <span>Joined: {viewingUser.created_at ? new Date(viewingUser.created_at).toLocaleString() : 'N/A'}</span>
                    <span>Updated: {viewingUser.updated_at ? new Date(viewingUser.updated_at).toLocaleString() : 'N/A'}</span>
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 px-6 py-4 flex items-center justify-between border-t border-gray-200">
              <button
                onClick={() => setViewingUser(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
              >
                Close
              </button>

              {viewingUser.id !== currentAdmin?.id && (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      handleConfirmBlockToggle(viewingUser);
                    }}
                    disabled={actionLoading}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg text-white ${
                      viewingUser.is_blocked
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                  >
                    {viewingUser.is_blocked ? 'Unblock Account' : 'Block Account'}
                  </button>
                  <button
                    onClick={() => {
                      setUserToDelete(viewingUser);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg"
                  >
                    Delete Account
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          BLOCK / UNBLOCK CONFIRMATION MODAL
      ====================================================================== */}
      {userToBlock && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
              userToBlock.is_blocked ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'
            }`}>
              {userToBlock.is_blocked ? (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              )}
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-2">
              {userToBlock.is_blocked ? `Unblock ${userToBlock.name}?` : `Block ${userToBlock.name}?`}
            </h3>

            <p className="text-xs text-gray-600 mb-6 leading-relaxed">
              {userToBlock.is_blocked
                ? 'This user will regain full access to initiate skill exchanges, send connection requests, and interact with other community members.'
                : 'Blocked users cannot log in, send or receive connection requests, or propose skill exchanges. Existing data will be preserved.'}
            </p>

            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={() => setUserToBlock(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={() => handleConfirmBlockToggle(userToBlock)}
                disabled={actionLoading}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors ${
                  userToBlock.is_blocked
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {actionLoading ? 'Processing...' : userToBlock.is_blocked ? 'Confirm Unblock' : 'Confirm Block'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          DELETE CONFIRMATION MODAL
      ====================================================================== */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-4">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Delete User Account?
            </h3>

            <p className="text-xs text-gray-600 mb-4 leading-relaxed">
              Are you sure you want to permanently delete <strong>{userToDelete.name}</strong> ({userToDelete.email})?
            </p>

            <div className="p-3 bg-red-50 rounded-lg border border-red-200 text-red-800 text-xs mb-6">
              <strong>Warning:</strong> This action cannot be undone. All linked profiles, offered skills, wanted skills, connection requests, and exchange proposals will be permanently removed.
            </div>

            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={actionLoading}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
              >
                {actionLoading ? 'Deleting...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

