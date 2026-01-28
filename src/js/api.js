// ========================================
// API Configuration & Helper Functions
// ========================================

const API_URL = 'http://localhost:3000';

// ========================================
// Generic API Functions
// ========================================

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` })
    }
  };

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers
    }
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || error || 'Request failed');
  }

  return response.json();
}

// ========================================
// Authentication Functions
// ========================================

async function register(userData) {
  const response = await apiRequest('/register', {
    method: 'POST',
    body: JSON.stringify({
      ...userData,
      role: 'user',
      isActive: true
    })
  });
  
  if (response.accessToken) {
    localStorage.setItem('token', response.accessToken);
    localStorage.setItem('user', JSON.stringify(response.user));
  }
  
  return response;
}

async function login(email, password) {
  const response = await apiRequest('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  
  if (response.accessToken) {
    localStorage.setItem('token', response.accessToken);
    localStorage.setItem('user', JSON.stringify(response.user));
  }
  
  return response;
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/src/index.html';
}

function getCurrentUser() {
  const userStr = localStorage.getItem('user');
  return userStr ? JSON.parse(userStr) : null;
}

function isLoggedIn() {
  return !!localStorage.getItem('token');
}

function isAdmin() {
  const user = getCurrentUser();
  return user && user.role === 'admin';
}

// ========================================
// User Functions
// ========================================

async function getAllUsers() {
  return apiRequest('/users');
}

async function getUserById(id) {
  return apiRequest(`/users/${id}`);
}

async function updateUser(id, data) {
  return apiRequest(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
}

async function banUser(id) {
  return updateUser(id, { isActive: false });
}

async function unbanUser(id) {
  return updateUser(id, { isActive: true });
}

// ========================================
// Campaign Functions
// ========================================

async function getAllCampaigns() {
  return apiRequest('/campaigns');
}

async function getApprovedCampaigns() {
  return apiRequest('/campaigns?isApproved=true');
}

async function getCampaignsByCategory(category) {
  return apiRequest(`/campaigns?isApproved=true&category=${category}`);
}

async function getCampaignById(id) {
  return apiRequest(`/campaigns/${id}`);
}

async function getUserCampaigns(userId) {
  return apiRequest(`/campaigns?userId=${userId}`);
}

async function createCampaign(campaignData) {
  const user = getCurrentUser();
  return apiRequest('/campaigns', {
    method: 'POST',
    body: JSON.stringify({
      ...campaignData,
      userId: user.id,
      raised: 0,
      isApproved: false,
      createdAt: new Date().toISOString().split('T')[0]
    })
  });
}

async function updateCampaign(id, data) {
  return apiRequest(`/campaigns/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
}

async function deleteCampaign(id) {
  return apiRequest(`/campaigns/${id}`, {
    method: 'DELETE'
  });
}

async function approveCampaign(id) {
  return updateCampaign(id, { isApproved: true });
}

async function rejectCampaign(id) {
  return updateCampaign(id, { isApproved: false });
}

// ========================================
// Pledge Functions
// ========================================

async function getAllPledges() {
  return apiRequest('/pledges');
}

async function getPledgesByCampaign(campaignId) {
  return apiRequest(`/pledges?campaignId=${campaignId}`);
}

async function getPledgesByUser(userId) {
  return apiRequest(`/pledges?userId=${userId}`);
}

async function createPledge(pledgeData) {
  const user = getCurrentUser();
  
  // Create the pledge
  const pledge = await apiRequest('/pledges', {
    method: 'POST',
    body: JSON.stringify({
      ...pledgeData,
      userId: user.id,
      createdAt: new Date().toISOString().split('T')[0]
    })
  });
  
  // Update campaign raised amount
  const campaign = await getCampaignById(pledgeData.campaignId);
  await updateCampaign(pledgeData.campaignId, {
    raised: (campaign.raised || 0) + pledgeData.amount
  });
  
  return pledge;
}

// ========================================
// Utility Functions
// ========================================

function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0
  }).format(amount);
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function getDaysRemaining(deadline) {
  const now = new Date();
  const end = new Date(deadline);
  const diff = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

function calculateProgress(raised, goal) {
  return Math.min(Math.round((raised / goal) * 100), 100);
}

// Convert image file to Base64
function imageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
}

// Show alert message
function showAlert(message, type = 'success') {
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.textContent = message;
  
  const container = document.querySelector('.dashboard-main') || document.querySelector('main') || document.body;
  container.insertBefore(alertDiv, container.firstChild);
  
  setTimeout(() => alertDiv.remove(), 3000);
}
