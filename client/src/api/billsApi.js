import { api, getErrorMessage } from './client';

/**
 * All backend calls for bills live here.
 * Components should not call axios directly.
 */

export async function fetchBills(params = {}) {
  try {
    const { data } = await api.get('/bills', { params });
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function fetchSummary() {
  try {
    const { data } = await api.get('/bills/summary');
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function fetchAnalytics(range = '6m', bounds = null) {
  try {
    const params = { range };
    if (range === 'custom' && bounds?.from && bounds?.to) {
      params.from = bounds.from;
      params.to = bounds.to;
    }
    const { data } = await api.get('/bills/analytics', { params });
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function createBill(payload) {
  try {
    const { data } = await api.post('/bills', payload);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function updateBill(id, payload) {
  try {
    const { data } = await api.put(`/bills/${id}`, payload);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function markBillPaid(id) {
  try {
    const { data } = await api.patch(`/bills/${id}/pay`);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function markBillUnpaid(id) {
  try {
    const { data } = await api.patch(`/bills/${id}/unpay`);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}

export async function deleteBill(id) {
  try {
    const { data } = await api.delete(`/bills/${id}`);
    return data.data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
}
