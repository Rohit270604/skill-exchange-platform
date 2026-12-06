import api from '../api/axios';

export const sessionService = {
  /**
   * List all learning sessions for current user.
   * @param {Object} params - { status: 'pending'|'accepted'|'scheduled'|'live'|'completed'|'cancelled', type: 'upcoming'|'incoming'|'sent'|'history' }
   */
  async getSessions(params = {}) {
    const response = await api.get('/learning-sessions', { params });
    return response.data;
  },

  /**
   * Get single session details by ID.
   */
  async getSessionById(sessionId) {
    const response = await api.get(`/learning-sessions/${sessionId}`);
    return response.data;
  },

  /**
   * Create / schedule a new learning session request.
   * @param {Object} data - { connection_id, partner_id, title, skill_name, description, scheduled_at }
   */
  async createSession(data) {
    const response = await api.post('/learning-sessions', data);
    return response.data;
  },

  /**
   * Accept an incoming session request.
   */
  async acceptSession(sessionId) {
    const response = await api.put(`/learning-sessions/${sessionId}/accept`);
    return response.data;
  },

  /**
   * Reject an incoming session request.
   */
  async rejectSession(sessionId) {
    const response = await api.put(`/learning-sessions/${sessionId}/reject`);
    return response.data;
  },

  /**
   * Cancel a pending or scheduled session.
   */
  async cancelSession(sessionId) {
    const response = await api.put(`/learning-sessions/${sessionId}/cancel`);
    return response.data;
  },

  /**
   * Authorize and get meeting room details to join the live video call.
   */
  async joinSession(sessionId) {
    const response = await api.post(`/learning-sessions/${sessionId}/join`);
    return response.data;
  },

  /**
   * Mark a session as completed after meeting ends.
   */
  async completeSession(sessionId) {
    const response = await api.put(`/learning-sessions/${sessionId}/complete`);
    return response.data;
  },
};

export default sessionService;
