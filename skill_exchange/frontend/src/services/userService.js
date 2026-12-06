import api from '../api/axios';

export const userService = {
  async listUsers(skip = 0, limit = 50) {
    const response = await api.get('/users', { params: { skip, limit } });
    return response.data;
  },

  async getUserProfile(userId) {
    const response = await api.get(`/users/${userId}`);
    return response.data;
  },

  async updateProfile(updateData) {
    const response = await api.put('/users/profile', updateData);
    const stored = localStorage.getItem('user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const updated = { ...parsed, ...response.data };
        localStorage.setItem('user', JSON.stringify(updated));
      } catch {
      }
    }
    return response.data;
  },
};

export default userService;
