import api from '../api/axios';

export const exchangeService = {
  async createExchange(proposalData) {
    const response = await api.post('/exchanges', proposalData);
    return response.data;
  },

  async getMyExchanges(status) {
    const params = {};
    if (status) params.status = status;
    const response = await api.get('/exchanges', { params });
    return response.data;
  },

  async updateExchangeStatus(exchangeId, newStatus) {
    const response = await api.patch(`/exchanges/${exchangeId}/status`, {
      status: newStatus,
    });
    return response.data;
  },
};

export default exchangeService;
