const API_BASE = '/api';

async function request(endpoint, options = {}) {
  const config = {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  };

  const res = await fetch(`${API_BASE}${endpoint}`, config);
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }

  return data;
}

// ── Auth & Users ───────────────────────────────────────────────────────────
export const loginUser = (email, password, role) =>
  request('/users/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, role }),
  });

export const registerUser = (data) =>
  request('/users/register', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const getUserById = (id) => request(`/users/${id}`);

export const listUsers = () => request('/users');

export const resetDatabase = () =>
  request('/users/reset-database', {
    method: 'POST',
  });

// ── Loans ──────────────────────────────────────────────────────────────────
export const fetchLoans = (status) =>
  request(`/loans${status ? `?status=${encodeURIComponent(status)}` : ''}`);

export const fetchLoanById = (id) => request(`/loans/${id}`);

export const createLoan = (data) =>
  request('/loans', {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const submitNegotiation = (loanId, data) =>
  request(`/loans/${loanId}/negotiate`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const finalizeLoan = (loanId, data) =>
  request(`/loans/${loanId}/finalize`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const repayLoan = (loanId, data) =>
  request(`/loans/${loanId}/repay`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

export const getAgreementDownloadUrl = (loanId) =>
  `${API_BASE}/loans/${loanId}/agreement`;

// ── Balance ────────────────────────────────────────────────────────────────
export const updateBalance = (userId, amount, action) =>
  request(`/users/${userId}/balance`, {
    method: 'POST',
    body: JSON.stringify({ amount, action }),
  });

// ── System Status ──────────────────────────────────────────────────────────
export const getSystemStatus = () => request('/system-status');
