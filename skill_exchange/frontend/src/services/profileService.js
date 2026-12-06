import api from '../api/axios';

export const profileService = {
  async getMyProfile() {
    const response = await api.get('/profile/me');
    return response.data;
  },

  async updateMyProfile(updateData) {
    const response = await api.put('/profile/me', updateData);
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

  async getPublicProfile(userId) {
    const response = await api.get(`/users/${userId}`);
    return response.data;
  },

  async addKnownSkill(skillData) {
    const response = await api.post('/profile/me/skills/known', skillData);
    return response.data;
  },

  async getMyKnownSkills() {
    const response = await api.get('/profile/me/skills/known');
    return response.data;
  },

  async removeKnownSkill(skillId) {
    const response = await api.delete(`/profile/me/skills/known/${skillId}`);
    return response.data;
  },

  async addWantedSkill(skillData) {
    const response = await api.post('/profile/me/skills/wanted', skillData);
    return response.data;
  },

  async getMyWantedSkills() {
    const response = await api.get('/profile/me/skills/wanted');
    return response.data;
  },

  async removeWantedSkill(skillId) {
    const response = await api.delete(`/profile/me/skills/wanted/${skillId}`);
    return response.data;
  },
};


export default profileService;
