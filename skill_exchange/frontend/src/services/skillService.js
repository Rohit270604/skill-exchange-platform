import api from '../api/axios';

export const skillService = {
  async browseSkills(category, search) {
    const params = {};
    if (category) params.category = category;
    if (search) params.search = search;
    const response = await api.get('/skills', { params });
    return response.data;
  },

  async createSkill(skillData) {
    const response = await api.post('/skills', skillData);
    return response.data;
  },

  async getMySkills() {
    const response = await api.get('/skills/my-skills');
    return response.data;
  },

  async addMySkill(userSkillData) {
    const response = await api.post('/skills/my-skills', userSkillData);
    return response.data;
  },

  async removeMySkill(userSkillId) {
    const response = await api.delete(`/skills/my-skills/${userSkillId}`);
    return response.data;
  },

  async searchSkills(query) {
    const params = {};
    if (query !== undefined) params.q = query;
    const response = await api.get('/skills/search', { params });
    return response.data;
  },

  async getCategories() {
    const response = await api.get('/skills/categories');
    return response.data;
  },

  async getSkillById(skillId) {
    const response = await api.get(`/skills/${skillId}`);
    return response.data;
  },
};


export default skillService;
