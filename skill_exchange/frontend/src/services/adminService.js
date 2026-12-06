import api from '../api/axios';

export const adminService = {
  /**
   * Fetch platform statistics
   * Returns: { total_users, active_users, blocked_users, total_skills, total_connections, pending_connection_requests, accepted_connections }
   */
  async getStatistics() {
    const response = await api.get('/admin/statistics');
    return response.data;
  },

  /**
   * Fetch paginated users list with optional search query
   */
  async getUsers({ page = 1, limit = 10, search = '' } = {}) {
    const params = { page, limit };
    if (search && search.trim()) {
      params.search = search.trim();
    }
    const response = await api.get('/admin/users', { params });
    return response.data;
  },

  /**
   * Fetch a single user by ID with complete profile
   */
  async getUserById(userId) {
    const response = await api.get(`/admin/users/${userId}`);
    return response.data;
  },

  /**
   * Block a user account
   */
  async blockUser(userId) {
    const response = await api.put(`/admin/users/${userId}/block`);
    return response.data;
  },

  /**
   * Unblock a user account
   */
  async unblockUser(userId) {
    const response = await api.put(`/admin/users/${userId}/unblock`);
    return response.data;
  },

  /**
   * Permanently delete a user account
   */
  async deleteUser(userId) {
    const response = await api.delete(`/admin/users/${userId}`);
    return response.data;
  },

  /**
   * Fetch master skills list
   */
  async getSkills({ limit = 300 } = {}) {
    const response = await api.get('/admin/skills', { params: { limit } });
    return response.data;
  },

  /**
   * Create a new skill in master catalog
   */
  async createSkill(skillData) {
    const response = await api.post('/admin/skills', skillData);
    return response.data;
  },

  /**
   * Update an existing skill
   */
  async updateSkill(skillId, skillData) {
    const response = await api.put(`/admin/skills/${skillId}`, skillData);
    return response.data;
  },

  /**
   * Deactivate or delete a skill
   */
  async deleteOrDeactivateSkill(skillId, deactivateOnly = true) {
    const response = await api.delete(`/admin/skills/${skillId}`, {
      params: { deactivate_only: deactivateOnly },
    });
    return response.data;
  },

  // =========================================================================
  // Reports and Analytics
  // =========================================================================

  /**
   * Fetch most popular skills (offered/known)
   * Returns: Array<{ id, name, category, user_count, percentage }>
   */
  async getPopularSkills({ limit = 10 } = {}) {
    const response = await api.get('/admin/reports/popular-skills', {
      params: { limit },
    });
    return response.data;
  },

  /**
   * Fetch most requested learning skills (wanted)
   * Returns: Array<{ id, name, category, request_count, percentage }>
   */
  async getLearningSkills({ limit = 10 } = {}) {
    const response = await api.get('/admin/reports/learning-skills', {
      params: { limit },
    });
    return response.data;
  },

  /**
   * Fetch user registration growth over time
   * Returns: Array<{ date, new_users, total_users, cumulative_users }>
   */
  async getUserGrowth({ days } = {}) {
    const params = {};
    if (days) params.days = days;
    const response = await api.get('/admin/reports/user-growth', { params });
    return response.data;
  },

  /**
   * Fetch user distribution by skill category
   * Returns: Array<{ category, user_count, skill_count, percentage }>
   */
  async getSkillsByCategory() {
    const response = await api.get('/admin/reports/skills-by-category');
    return response.data;
  },

  /**
   * Fetch comprehensive reports summary metrics
   * Returns: { total_users, active_users, blocked_users, total_skills, total_connections, pending_connection_requests, accepted_connections }
   */
  async getReportsSummary() {
    const response = await api.get('/admin/reports/summary');
    return response.data;
  },
};

export default adminService;

