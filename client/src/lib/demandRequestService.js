/**
 * demandRequestService.js — Demand Request API wrappers
 *
 * POST /api/demand-requests         → createDemandRequest(data)
 * GET  /api/demand-requests/public  → getPublicDemandRequests(params)
 * GET  /api/demand-requests/my      → getMyDemandRequests(params)
 */
import api from './api';

export async function createDemandRequest(payload) {
  try {
    const { data: res } = await api.post('/demand-requests', payload);
    if (res.success) return res.data;
    throw new Error(res.message || 'Failed to submit demand request.');
  } catch (error) {
    const msg =
      error.response?.data?.message ||
      error.message ||
      'Failed to submit demand request. Please try again.';
    throw new Error(msg);
  }
}

export async function getPublicDemandRequests(params = {}) {
  try {
    const { data: res } = await api.get('/demand-requests/public', { params });
    if (res.success) {
      return {
        requests: res.data || [],
        total: res.total || 0,
        totalPages: res.totalPages || 1,
        page: res.page || 1,
        productTypes: res.productTypes || [],
      };
    }
    throw new Error(res.message || 'Failed to load demand requests.');
  } catch (error) {
    const msg =
      error.response?.data?.message ||
      error.message ||
      'Failed to load demand requests.';
    throw new Error(msg);
  }
}

export async function getMyDemandRequests(params = {}) {
  try {
    const { data: res } = await api.get('/demand-requests/my', { params });
    if (res.success) {
      return {
        requests: res.data,
        total: res.total,
        totalPages: res.totalPages,
        page: res.page,
      };
    }
    throw new Error(res.message || 'Failed to load demand requests.');
  } catch (error) {
    const msg =
      error.response?.data?.message ||
      error.message ||
      'Failed to load demand requests.';
    throw new Error(msg);
  }
}
