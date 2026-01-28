document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  
  if (!isLoggedIn()) {
    window.location.href = '../auth/auth.html';
    return;
  }
  
  if (page === 'create-campaign') {
    initCreateCampaignPage();
  } else if (page === 'dashboard') {
    initDashboardPage();
  } else if (page === 'my-campaigns') {
    initMyCampaignsPage();
  } else if (page === 'my-pledges') {
    initPledgesPage();
  }
});

let userCampaigns = [];

// ==================== CREATE CAMPAIGN PAGE ====================
function initCreateCampaignPage() {
  // Set minimum deadline to tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  document.getElementById('deadline').min = tomorrow.toISOString().split('T')[0];
  
  setupForm();
  setupImagePreview();
}

function setupForm() {
  document.getElementById('campaign-form').addEventListener('submit', handleSubmit);
}

function setupImagePreview() {
  const imageInput = document.getElementById('image');
  const preview = document.getElementById('image-preview');
  const previewImg = document.getElementById('preview-img');
  
  imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        preview.style.display = 'block';
      };
      reader.readAsDataURL(file);
    } else {
      preview.style.display = 'none';
    }
  });
}

async function handleSubmit(e) {
  e.preventDefault();
  
  const title = document.getElementById('title').value.trim();
  const description = document.getElementById('description').value.trim();
  const goal = parseFloat(document.getElementById('goal').value);
  const deadline = document.getElementById('deadline').value;
  const category = document.getElementById('category').value;
  const imageFile = document.getElementById('image').files[0];
  
  // Validation
  if (!title || !description || !goal || !deadline || !category) {
    showAlert('Please fill in all required fields', 'danger');
    return;
  }
  
  if (goal < 100) {
    showAlert('Funding goal must be at least $100', 'danger');
    return;
  }
  
  if (new Date(deadline) <= new Date()) {
    showAlert('Deadline must be in the future', 'danger');
    return;
  }
  
  try {
    // Convert image to Base64 if provided
    let image = '';
    if (imageFile) {
      image = await imageToBase64(imageFile);
    }
    
    await createCampaign({
      title,
      description,
      goal,
      deadline,
      category,
      image
    });
    
    showAlert('Campaign created successfully! It will be reviewed by our team.', 'success');
    
    setTimeout(() => {
      window.location.href = 'my-campaigns.html';
    }, 2000);
    
  } catch (error) {
    showAlert('Error creating campaign: ' + error.message, 'danger');
  }
}

// ==================== DASHBOARD PAGE ====================
function initDashboardPage() {
  const user = getCurrentUser();
  
  // Redirect admin to admin dashboard
  if (user.role === 'admin') {
    window.location.href = '../admin/dashboard.html';
    return;
  }
  
  document.getElementById('user-name').textContent = user.firstName;
  loadDashboardData();
}

async function loadDashboardData() {
  const user = getCurrentUser();
  
  try {
    // Load user's campaigns
    const campaigns = await getUserCampaigns(user.id);
    const totalRaised = campaigns.reduce((sum, c) => sum + (c.raised || 0), 0);
    
    // Load user's pledges
    const pledges = await getPledgesByUser(user.id);
    const totalContributed = pledges.reduce((sum, p) => sum + p.amount, 0);
    
    // Update stats
    document.getElementById('stat-campaigns').textContent = campaigns.length;
    document.getElementById('stat-raised').textContent = formatCurrency(totalRaised);
    document.getElementById('stat-pledges').textContent = pledges.length;
    document.getElementById('stat-contributed').textContent = formatCurrency(totalContributed);
    
    // Render campaigns table
    renderDashboardCampaignsTable(campaigns.slice(0, 5));
    
    // Render pledges table
    await renderDashboardPledgesTable(pledges.slice(0, 5));
    
  } catch (error) {
    console.error('Error loading dashboard:', error);
  }
}

function renderDashboardCampaignsTable(campaigns) {
  const tbody = document.getElementById('campaigns-table');
  
  if (campaigns.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center">
          No campaigns yet. <a href="create-campaign.html">Create your first campaign!</a>
        </td>
      </tr>
    `;
    return;
  }
  
  tbody.innerHTML = campaigns.map(campaign => `
    <tr>
      <td>${campaign.title}</td>
      <td>${formatCurrency(campaign.goal)}</td>
      <td>${formatCurrency(campaign.raised || 0)}</td>
      <td>
        <span class="badge ${campaign.isApproved ? 'badge-success' : 'badge-warning'}">
          ${campaign.isApproved ? 'Approved' : 'Pending'}
        </span>
      </td>
      <td>${formatDate(campaign.deadline)}</td>
    </tr>
  `).join('');
}

async function renderDashboardPledgesTable(pledges) {
  const tbody = document.getElementById('pledges-table');
  
  if (pledges.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="3" class="text-center">
          No pledges yet. <a href="../index.html">Browse campaigns to support!</a>
        </td>
      </tr>
    `;
    return;
  }
  
  // Get campaign names
  const campaignNames = {};
  for (const pledge of pledges) {
    if (!campaignNames[pledge.campaignId]) {
      try {
        const campaign = await getCampaignById(pledge.campaignId);
        campaignNames[pledge.campaignId] = campaign.title;
      } catch {
        campaignNames[pledge.campaignId] = 'Unknown Campaign';
      }
    }
  }
  
  tbody.innerHTML = pledges.map(pledge => `
    <tr>
      <td>${campaignNames[pledge.campaignId]}</td>
      <td>${formatCurrency(pledge.amount)}</td>
      <td>${formatDate(pledge.createdAt)}</td>
    </tr>
  `).join('');
}

// ==================== MY CAMPAIGNS PAGE ====================
function initMyCampaignsPage() {
  loadCampaigns();
}

async function loadCampaigns() {
  const user = getCurrentUser();
  
  try {
    userCampaigns = await getUserCampaigns(user.id);
    renderCampaigns();
  } catch (error) {
    console.error('Error loading campaigns:', error);
  }
}

function renderCampaigns() {
  const container = document.getElementById('campaigns-container');
  const noCampaigns = document.getElementById('no-campaigns');
  
  if (userCampaigns.length === 0) {
    container.innerHTML = '';
    noCampaigns.classList.remove('hidden');
    return;
  }
  
  noCampaigns.classList.add('hidden');
  
  container.innerHTML = userCampaigns.map(campaign => {
    const progress = calculateProgress(campaign.raised || 0, campaign.goal);
    const daysLeft = getDaysRemaining(campaign.deadline);
    
    return `
      <div class="card campaign-card">
        <div class="card-image">
          ${campaign.image 
            ? `<img src="${campaign.image}" alt="${campaign.title}" class="card-image">`
            : `<div class="card-image" style="display:flex;align-items:center;justify-content:center;color:white;font-size:3rem;">📦</div>`
          }
          <span class="category-badge">${campaign.category}</span>
        </div>
        <div class="card-body">
          <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:0.5rem;">
            <h3 class="card-title" style="margin:0;">${campaign.title}</h3>
            <span class="badge ${campaign.isApproved ? 'badge-success' : 'badge-warning'}">
              ${campaign.isApproved ? 'Approved' : 'Pending'}
            </span>
          </div>
          <p class="card-text">${campaign.description.substring(0, 80)}...</p>
          
          <div class="campaign-progress">
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${progress}%"></div>
            </div>
            <div class="campaign-stats">
              <span class="raised">${formatCurrency(campaign.raised || 0)}</span>
              <span class="goal">of ${formatCurrency(campaign.goal)}</span>
            </div>
          </div>
          
          <div class="campaign-meta">
            <span>${progress}% funded</span>
            <span>${daysLeft} days left</span>
          </div>
          
          <div style="display:flex;gap:0.5rem;margin-top:1rem;">
            <button class="btn btn-sm btn-outline" onclick="viewDetails(${campaign.id})">View</button>
            <button class="btn btn-sm btn-primary" onclick="openEditModal(${campaign.id})">Edit</button>
            <button class="btn btn-sm btn-danger" onclick="deleteCampaignConfirm(${campaign.id})">Delete</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// View campaign details with pledges
async function viewDetails(campaignId) {
  const campaign = userCampaigns.find(c => c.id === campaignId);
  if (!campaign) return;
  
  const pledges = await getPledgesByCampaign(campaignId);
  const progress = calculateProgress(campaign.raised || 0, campaign.goal);
  
  document.getElementById('details-title').textContent = campaign.title;
  document.getElementById('details-body').innerHTML = `
    ${campaign.image ? `<img src="${campaign.image}" alt="${campaign.title}" style="width:100%;border-radius:8px;margin-bottom:1rem;">` : ''}
    
    <p><strong>Status:</strong> 
      <span class="badge ${campaign.isApproved ? 'badge-success' : 'badge-warning'}">
        ${campaign.isApproved ? 'Approved' : 'Pending Review'}
      </span>
    </p>
    
    <p><strong>Category:</strong> ${campaign.category}</p>
    <p><strong>Description:</strong></p>
    <p>${campaign.description}</p>
    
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
    
    <h4 class="mt-2">Pledges (${pledges.length})</h4>
    ${pledges.length > 0 
      ? `
        <table style="margin-top:0.5rem;">
          <thead>
            <tr>
              <th>Amount</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${pledges.map(p => `
              <tr>
                <td>${formatCurrency(p.amount)}</td>
                <td>${formatDate(p.createdAt)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `
      : '<p>No pledges yet.</p>'
    }
  `;
  
  document.getElementById('details-modal').classList.add('active');
}

function closeDetailsModal() {
  document.getElementById('details-modal').classList.remove('active');
}

// Edit campaign
function openEditModal(campaignId) {
  const campaign = userCampaigns.find(c => c.id === campaignId);
  if (!campaign) return;
  
  document.getElementById('edit-id').value = campaign.id;
  document.getElementById('edit-title').value = campaign.title;
  document.getElementById('edit-description').value = campaign.description;
  document.getElementById('edit-deadline').value = campaign.deadline;
  document.getElementById('edit-category').value = campaign.category;
  
  document.getElementById('edit-modal').classList.add('active');
}

function closeEditModal() {
  document.getElementById('edit-modal').classList.remove('active');
}

async function saveEdit() {
  const id = parseInt(document.getElementById('edit-id').value);
  const data = {
    title: document.getElementById('edit-title').value,
    description: document.getElementById('edit-description').value,
    deadline: document.getElementById('edit-deadline').value,
    category: document.getElementById('edit-category').value
  };
  
  try {
    await updateCampaign(id, data);
    closeEditModal();
    showAlert('Campaign updated successfully!', 'success');
    loadCampaigns();
  } catch (error) {
    showAlert('Error updating campaign: ' + error.message, 'danger');
  }
}

// Delete campaign
async function deleteCampaignConfirm(campaignId) {
  if (!confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) {
    return;
  }
  
  try {
    await deleteCampaign(campaignId);
    showAlert('Campaign deleted successfully!', 'success');
    loadCampaigns();
  } catch (error) {
    showAlert('Error deleting campaign: ' + error.message, 'danger');
  }
}

// Close modals when clicking outside
document.querySelectorAll('.modal-overlay').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
      e.target.classList.remove('active');
    }
  });
});

// ==================== MY PLEDGES PAGE ====================
function initPledgesPage() {
  loadPledges();
}

async function loadPledges() {
  const user = getCurrentUser();
  
  try {
    const pledges = await getPledgesByUser(user.id);
    
    if (pledges.length === 0) {
      document.getElementById('pledges-table').innerHTML = '';
      document.getElementById('no-pledges').classList.remove('hidden');
      return;
    }
    
    // Calculate stats
    const totalPledged = pledges.reduce((sum, p) => sum + p.amount, 0);
    const uniqueCampaigns = [...new Set(pledges.map(p => p.campaignId))];
    
    document.getElementById('total-pledged').textContent = formatCurrency(totalPledged);
    document.getElementById('total-campaigns').textContent = uniqueCampaigns.length;
    
    // Get campaign details for each pledge
    const campaignDetails = {};
    for (const pledge of pledges) {
      if (!campaignDetails[pledge.campaignId]) {
        try {
          campaignDetails[pledge.campaignId] = await getCampaignById(pledge.campaignId);
        } catch {
          campaignDetails[pledge.campaignId] = { title: 'Unknown Campaign', isApproved: false };
        }
      }
    }
    
    // Render table
    const tbody = document.getElementById('pledges-table');
    tbody.innerHTML = pledges.map(pledge => {
      const campaign = campaignDetails[pledge.campaignId];
      return `
        <tr>
          <td>${campaign.title}</td>
          <td>${formatCurrency(pledge.amount)}</td>
          <td>${formatDate(pledge.createdAt)}</td>
          <td>
            <span class="badge ${campaign.isApproved ? 'badge-success' : 'badge-warning'}">
              ${campaign.isApproved ? 'Active' : 'Pending'}
            </span>
          </td>
        </tr>
      `;
    }).join('');
    
  } catch (error) {
    console.error('Error loading pledges:', error);
    document.getElementById('pledges-table').innerHTML = `
      <tr>
        <td colspan="4" class="text-center">Error loading pledges. Please try again.</td>
      </tr>
    `;
  }
}