import api from '../api/axios';

export const connectionService = {
  async sendConnection(requestData) {
    const response = await api.post('/connections', requestData);
    return response.data;
  },

  async getReceivedConnections(status) {
    const params = {};
    if (status) params.status = status;
    const response = await api.get('/connections/received', { params });
    return response.data;
  },

  async getSentConnections(status) {
    const params = {};
    if (status) params.status = status;
    const response = await api.get('/connections/sent', { params });
    return response.data;
  },

  async acceptConnection(connectionId) {
    const response = await api.put(`/connections/${connectionId}/accept`);
    return response.data;
  },

  async rejectConnection(connectionId) {
    const response = await api.put(`/connections/${connectionId}/reject`);
    return response.data;
  },

  async cancelConnection(connectionId) {
    const response = await api.delete(`/connections/${connectionId}`);
    return response.data;
  },

  async getConnectionWithUser(userId) {
    const targetId = Number(userId);
    const [sent, received] = await Promise.all([
      this.getSentConnections(),
      this.getReceivedConnections(),
    ]);

    const sentMatch = Array.isArray(sent)
      ? sent.find((c) => c.receiver_id === targetId && c.status !== 'cancelled')
      : null;
    if (sentMatch) {
      return { connection: sentMatch, direction: 'sent' };
    }

    const recvMatch = Array.isArray(received)
      ? received.find((c) => c.sender_id === targetId && c.status !== 'cancelled')
      : null;
    if (recvMatch) {
      return { connection: recvMatch, direction: 'received' };
    }

    return null;
  },

  async getAcceptedConnections() {
    const [sent, received] = await Promise.all([
      this.getSentConnections('accepted'),
      this.getReceivedConnections('accepted'),
    ]);

    const sentList = Array.isArray(sent) ? sent : [];
    const recvList = Array.isArray(received) ? received : [];

    const partners = [];
    const seenUserIds = new Set();

    for (const item of sentList) {
      const partnerUser = item.receiver || {
        id: item.receiver_id,
        name: item.receiver_name,
        email: item.receiver_email,
      };
      if (partnerUser && !seenUserIds.has(partnerUser.id)) {
        seenUserIds.add(partnerUser.id);
        partners.push({
          connectionId: item.id,
          direction: 'sent',
          partner: partnerUser,
          connectedAt: item.updated_at || item.created_at,
          message: item.message,
          raw: item,
        });
      }
    }

    for (const item of recvList) {
      const partnerUser = item.sender || {
        id: item.sender_id,
        name: item.sender_name,
        email: item.sender_email,
      };
      if (partnerUser && !seenUserIds.has(partnerUser.id)) {
        seenUserIds.add(partnerUser.id);
        partners.push({
          connectionId: item.id,
          direction: 'received',
          partner: partnerUser,
          connectedAt: item.updated_at || item.created_at,
          message: item.message,
          raw: item,
        });
      }
    }

    return partners;
  },
};

export default connectionService;
