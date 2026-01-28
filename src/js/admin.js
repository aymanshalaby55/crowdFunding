// ==========================================
// USERS PAGE
// ==========================================
let usersPageData = [];

function initUsersPage() {
  if (!isLoggedIn()) {
    window.location.href = '../auth/auth.html';
    return;
  }
  
  const user = getCurrentUser();
  if (user.role !== 'admin') {
    window.location.href = '../user/dashboard.html';
    return;
  }
  
  loadUsers();
  setupUsersFilters();
}

async function loadUsers() {
  try {
    usersPageData = await getAllUsers();
    renderUsers(usersPageData);
  } catch (error) {
    console.error('Error loading users:', error);
  }
}

function renderUsers(users) {
  const tbody = document.getElementById('users-table');
  const currentUser = getCurrentUser();
  
  document.getElementById('user-count').textContent = `${users.length} users`;
  
  if (users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center">No users found</td></tr>';
    return;
  }
  
  tbody.innerHTML = users.map(user => `
    <tr>
      <td>${user.id}</td>
      <td>${user.firstName} ${user.lastName}</td>
      <td>${user.email}</td>
      <td><span class="badge ${user.role === 'admin' ? 'badge-primary' : 'badge-success'}">${user.role}</span></td>
      <td><span class="badge ${user.isActive ? 'badge-success' : 'badge-danger'}">${user.isActive ? 'Active' : 'Banned'}</span></td>
      <td>
        ${user.id !== currentUser.id && user.role !== 'admin' 
          ? user.isActive 
            ? `<button class="btn btn-sm btn-danger" onclick="toggleBan(${user.id}, false)">Ban</button>`
            : `<button class="btn btn-sm btn-success" onclick="toggleBan(${user.id}, true)">Unban</button>`
          : '<span style="color:var(--text-light);">-</span>'
        }
      </td>
    </tr>
  `).join('');
}

function setupUsersFilters() {
  document.getElementById('search-input').addEventListener('input', filterUsers);
  document.getElementById('status-filter').addEventListener('change', filterUsers);
  document.getElementById('role-filter').addEventListener('change', filterUsers);
}

function filterUsers() {
  const searchTerm = document.getElementById('search-input').value.toLowerCase();
  const statusFilter = document.getElementById('status-filter').value;
  const roleFilter = document.getElementById('role-filter').value;
  
  let filtered = usersPageData.filter(user => {
    const matchesSearch = user.firstName.toLowerCase().includes(searchTerm) ||
                          user.lastName.toLowerCase().includes(searchTerm) ||
                          user.email.toLowerCase().includes(searchTerm);
    
    const matchesStatus = !statusFilter || 
                          (statusFilter === 'active' && user.isActive) ||
                          (statusFilter === 'banned' && !user.isActive);
    
    const matchesRole = !roleFilter || user.role === roleFilter;
    
    return matchesSearch && matchesStatus && matchesRole;
  });
  
  renderUsers(filtered);
}

async function toggleBan(userId, activate) {
  const action = activate ? 'unban' : 'ban';
  if (!confirm(`Are you sure you want to ${action} this user?`)) return;
  
  try {
    if (activate) {
      await unbanUser(userId);
    } else {
      await banUser(userId);
    }
    
    showAlert(`User ${activate ? 'unbanned' : 'banned'} successfully!`, 'success');
    loadUsers();
  } catch (error) {
    showAlert(`Error ${action}ning user`, 'danger');
  }
}


// ==========================================
// PLEDGES PAGE
// ==========================================
let pledgesPagePledges = [];
let pledgesPageUsers = [];
let pledgesPageCampaigns = [];

function initPledgesPage() {
  if (!isLoggedIn()) {
    window.location.href = '../auth/auth.html';
    return;
  }
  
  const user = getCurrentUser();
  if (user.role !== 'admin') {
    window.location.href = '../user/dashboard.html';
    return;
  }
  
  loadPledgesData();
  setupPledgesFilters();
}

async function loadPledgesData() {
  try {
    [pledgesPagePledges, pledgesPageUsers, pledgesPageCampaigns] = await Promise.all([
      getAllPledges(),
      getAllUsers(),
      getAllCampaigns()
    ]);
    
    // Populate campaign filter
    const campaignFilter = document.getElementById('campaign-filter');
    pledgesPageCampaigns.forEach(campaign => {
      const option = document.createElement('option');
      option.value = campaign.id;
      option.textContent = campaign.title.substring(0, 40);
      campaignFilter.appendChild(option);
    });
    
    // Calculate stats
    const totalAmount = pledgesPagePledges.reduce((sum, p) => sum + p.amount, 0);
    const avgPledge = pledgesPagePledges.length > 0 ? totalAmount / pledgesPagePledges.length : 0;
    
    document.getElementById('total-amount').textContent = formatCurrency(totalAmount);
    document.getElementById('total-pledges').textContent = pledgesPagePledges.length;
    document.getElementById('avg-pledge').textContent = formatCurrency(avgPledge);
    
    renderPledges(pledgesPagePledges);
  } catch (error) {
    console.error('Error loading data:', error);
  }
}

function renderPledges(pledges) {
  const tbody = document.getElementById('pledges-table');
  
  document.getElementById('pledge-count').textContent = `${pledges.length} pledges`;
  
  if (pledges.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">No pledges found</td></tr>';
    return;
  }
  
  tbody.innerHTML = pledges.map(pledge => {
    const campaign = pledgesPageCampaigns.find(c => c.id === pledge.campaignId);
    const user = pledgesPageUsers.find(u => u.id === pledge.userId);
    
    return `
      <tr>
        <td>${pledge.id}</td>
        <td>${campaign ? campaign.title.substring(0, 30) : 'Unknown Campaign'}</td>
        <td>${user ? `${user.firstName} ${user.lastName}` : 'Unknown User'}</td>
        <td>${formatCurrency(pledge.amount)}</td>
        <td>${formatDate(pledge.createdAt)}</td>
      </tr>
    `;
  }).join('');
}

function setupPledgesFilters() {
  document.getElementById('search-input').addEventListener('input', filterPledges);
  document.getElementById('campaign-filter').addEventListener('change', filterPledges);
}

function filterPledges() {
  const searchTerm = document.getElementById('search-input').value.toLowerCase();
  const campaignId = document.getElementById('campaign-filter').value;
  
  let filtered = pledgesPagePledges.filter(pledge => {
    const campaign = pledgesPageCampaigns.find(c => c.id === pledge.campaignId);
    const user = pledgesPageUsers.find(u => u.id === pledge.userId);
    
    const matchesSearch = !searchTerm || 
                          (campaign && campaign.title.toLowerCase().includes(searchTerm)) ||
                          (user && `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchTerm));
    
    const matchesCampaign = !campaignId || pledge.campaignId === parseInt(campaignId);
    
    return matchesSearch && matchesCampaign;
  });
  
  renderPledges(filtered);
}


// ==========================================
// DASHBOARD PAGE
// ==========================================
function initDashboardPage() {
  if (!isLoggedIn()) {
    window.location.href = '../auth/auth.html';
    return;
  }
  
  const user = getCurrentUser();
  if (user.role !== 'admin') {
    window.location.href = '../user/dashboard.html';
    return;
  }
  
  loadDashboardData();
}

async function loadDashboardData() {
  try {
    // Load all data
    const [users, campaigns, pledges] = await Promise.all([
      getAllUsers(),
      getAllCampaigns(),
      getAllPledges()
    ]);
    
    // Calculate stats
    const pendingCampaigns = campaigns.filter(c => !c.isApproved);
    const totalPledged = pledges.reduce((sum, p) => sum + p.amount, 0);
    
    // Update stats
    document.getElementById('stat-users').textContent = users.length;
    document.getElementById('stat-campaigns').textContent = campaigns.length;
    document.getElementById('stat-pending').textContent = pendingCampaigns.length;
    document.getElementById('stat-pledges').textContent = formatCurrency(totalPledged);
    
    // Render pending campaigns
    renderPendingCampaigns(pendingCampaigns.slice(0, 5), users);
    
    // Render recent users
    renderRecentUsers(users.slice(-5).reverse());
    
  } catch (error) {
    console.error('Error loading dashboard:', error);
  }
}

function renderPendingCampaigns(campaigns, users) {
  const tbody = document.getElementById('pending-campaigns');
  
  if (campaigns.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center">No pending campaigns</td></tr>';
    return;
  }
  
  tbody.innerHTML = campaigns.map(campaign => {
    const creator = users.find(u => u.id === campaign.userId);
    return `
      <tr>
        <td>${campaign.title}</td>
        <td>${creator ? `${creator.firstName} ${creator.lastName}` : 'Unknown'}</td>
        <td>${formatCurrency(campaign.goal)}</td>
        <td>${campaign.category}</td>
        <td>
          <button class="btn btn-sm btn-success" onclick="quickApprove(${campaign.id})">Approve</button>
          <button class="btn btn-sm btn-danger" onclick="quickReject(${campaign.id})">Reject</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderRecentUsers(users) {
  const tbody = document.getElementById('recent-users');
  
  if (users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center">No users yet</td></tr>';
    return;
  }
  
  tbody.innerHTML = users.map(user => `
    <tr>
      <td>${user.firstName} ${user.lastName}</td>
      <td>${user.email}</td>
      <td><span class="badge ${user.role === 'admin' ? 'badge-primary' : 'badge-success'}">${user.role}</span></td>
      <td><span class="badge ${user.isActive ? 'badge-success' : 'badge-danger'}">${user.isActive ? 'Active' : 'Banned'}</span></td>
    </tr>
  `).join('');
}

async function quickApprove(campaignId) {
  try {
    await approveCampaign(campaignId);
    showAlert('Campaign approved!', 'success');
    loadDashboardData();
  } catch (error) {
    showAlert('Error approving campaign', 'danger');
  }
}

async function quickReject(campaignId) {
  if (!confirm('Are you sure you want to reject this campaign?')) return;
  
  try {
    await deleteCampaign(campaignId);
    showAlert('Campaign rejected and removed', 'success');
    loadDashboardData();
  } catch (error) {
    showAlert('Error rejecting campaign', 'danger');
  }
}


// ==========================================
// CAMPAIGNS PAGE
// ==========================================
let campaignsPageCampaigns = [];
let campaignsPageUsers = [];

function initCampaignsPage() {
  if (!isLoggedIn()) {
    window.location.href = '../auth/auth.html';
    return;
  }
  
  const user = getCurrentUser();
  if (user.role !== 'admin') {
    window.location.href = '../user/dashboard.html';
    return;
  }
  
  loadCampaignsData();
  setupCampaignsFilters();
}

async function loadCampaignsData() {
  try {
    [campaignsPageCampaigns, campaignsPageUsers] = await Promise.all([
      getAllCampaigns(),
      getAllUsers()
    ]);
    renderCampaigns(campaignsPageCampaigns);
  } catch (error) {
    console.error('Error loading data:', error);
  }
}

function renderCampaigns(campaigns) {
  const tbody = document.getElementById('campaigns-table');
  
  document.getElementById('campaign-count').textContent = `${campaigns.length} campaigns`;
  
  if (campaigns.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center">No campaigns found</td></tr>';
    return;
  }
  
  tbody.innerHTML = campaigns.map(campaign => {
    const creator = campaignsPageUsers.find(u => u.id === campaign.userId);
    return `
      <tr>
        <td>${campaign.id}</td>
        <td>${campaign.title.substring(0, 30)}${campaign.title.length > 30 ? '...' : ''}</td>
        <td>${creator ? creator.firstName : 'Unknown'}</td>
        <td>${formatCurrency(campaign.goal)}</td>
        <td>${formatCurrency(campaign.raised || 0)}</td>
        <td>${campaign.category}</td>
        <td>
          <span class="badge ${campaign.isApproved ? 'badge-success' : 'badge-warning'}">
            ${campaign.isApproved ? 'Approved' : 'Pending'}
          </span>
        </td>
        <td>
          <button class="btn btn-sm btn-outline" onclick="viewCampaign(${campaign.id})">View</button>
          ${!campaign.isApproved 
            ? `<button class="btn btn-sm btn-success" onclick="approve(${campaign.id})">Approve</button>`
            : `<button class="btn btn-sm btn-warning" onclick="unapprove(${campaign.id})">Unapprove</button>`
          }
          <button class="btn btn-sm btn-danger" onclick="removeCampaign(${campaign.id})">Delete</button>
        </td>
      </tr>
    `;
  }).join('');
}

function setupCampaignsFilters() {
  document.getElementById('search-input').addEventListener('input', filterCampaigns);
  document.getElementById('status-filter').addEventListener('change', filterCampaigns);
  document.getElementById('category-filter').addEventListener('change', filterCampaigns);
}

function filterCampaigns() {
  const searchTerm = document.getElementById('search-input').value.toLowerCase();
  const statusFilter = document.getElementById('status-filter').value;
  const categoryFilter = document.getElementById('category-filter').value;
  
  let filtered = campaignsPageCampaigns.filter(campaign => {
    const matchesSearch = campaign.title.toLowerCase().includes(searchTerm) ||
                          campaign.description.toLowerCase().includes(searchTerm);
    
    const matchesStatus = !statusFilter || 
                          (statusFilter === 'approved' && campaign.isApproved) ||
                          (statusFilter === 'pending' && !campaign.isApproved);
    
    const matchesCategory = !categoryFilter || campaign.category === categoryFilter;
    
    return matchesSearch && matchesStatus && matchesCategory;
  });
  
  renderCampaigns(filtered);
}

async function viewCampaign(campaignId) {
  const campaign = campaignsPageCampaigns.find(c => c.id === campaignId);
  if (!campaign) return;
  
  const creator = campaignsPageUsers.find(u => u.id === campaign.userId);
  const pledges = await getPledgesByCampaign(campaignId);
  const progress = calculateProgress(campaign.raised || 0, campaign.goal);
  
  document.getElementById('modal-title').textContent = campaign.title;
  document.getElementById('modal-body').innerHTML = `
    ${campaign.image ? `<img src="${campaign.image}" alt="${campaign.title}" style="width:100%;border-radius:8px;margin-bottom:1rem;">` : ''}
    
    <p><strong>Status:</strong> 
      <span class="badge ${campaign.isApproved ? 'badge-success' : 'badge-warning'}">
        ${campaign.isApproved ? 'Approved' : 'Pending'}
      </span>
    </p>
    
    <p><strong>Creator:</strong> ${creator ? `${creator.firstName} ${creator.lastName} (${creator.email})` : 'Unknown'}</p>
    <p><strong>Category:</strong> ${campaign.category}</p>
    <p><strong>Description:</strong></p>
    <p style="background:var(--bg-light);padding:1rem;border-radius:8px;">${campaign.description}</p>
    
    <div class="campaign-progress mt-2">
      <div class="progress-bar">
        <div class="progress-fill" style="width: ${progress}%"></div>
      </div>
      <div class="campaign-stats">
        <span class="raised">${formatCurrency(campaign.raised || 0)} raised</span>
        <span class="goal">of ${formatCurrency(campaign.goal)} goal</span>
      </div>
    </div>
    
    <p class="mt-2"><strong>Deadline:</strong> ${formatDate(campaign.deadline)}</p>
    <p><strong>Created:</strong> ${formatDate(campaign.createdAt)}</p>
    <p><strong>Total Pledges:</strong> ${pledges.length}</p>
  `;
  
  document.getElementById('modal-footer').innerHTML = `
    <button class="btn btn-outline" onclick="closeModal()">Close</button>
    ${!campaign.isApproved 
      ? `<button class="btn btn-success" onclick="approve(${campaign.id}); closeModal();">Approve</button>`
      : `<button class="btn btn-warning" onclick="unapprove(${campaign.id}); closeModal();">Unapprove</button>`
    }
    <button class="btn btn-danger" onclick="removeCampaign(${campaign.id}); closeModal();">Delete</button>
  `;
  
  document.getElementById('details-modal').classList.add('active');
}

function closeModal() {
  document.getElementById('details-modal').classList.remove('active');
}

async function approve(campaignId) {
  try {
    await approveCampaign(campaignId);
    showAlert('Campaign approved!', 'success');
    loadCampaignsData();
  } catch (error) {
    showAlert('Error approving campaign', 'danger');
  }
}

async function unapprove(campaignId) {
  try {
    await rejectCampaign(campaignId);
    showAlert('Campaign unapproved', 'success');
    loadCampaignsData();
  } catch (error) {
    showAlert('Error unapproving campaign', 'danger');
  }
}

async function removeCampaign(campaignId) {
  if (!confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) return;
  
  try {
    await deleteCampaign(campaignId);
    showAlert('Campaign deleted', 'success');
    loadCampaignsData();
  } catch (error) {
    showAlert('Error deleting campaign', 'danger');
  }
}

// Close modal when clicking outside
document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('details-modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal-overlay')) {
        closeModal();
      }
    });
  }
});