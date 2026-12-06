import api from '../api/axios';

export const recommendationService = {
  async getRecommendations({ limit = 10, skip = 0 } = {}) {
    const response = await api.get('/recommendations', {
      params: { limit, skip },
    });
    return response.data;
  },
};

export default recommendationService;
