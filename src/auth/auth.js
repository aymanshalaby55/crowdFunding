// ========================================
// Authentication Page Logic
// ========================================

// Check if already logged in
document.addEventListener('DOMContentLoaded', () => {
  if (isLoggedIn()) {
    redirectToDashboard();
  }
  
  setupTabs();
  setupForms();
});

// Redirect based on user role
function redirectToDashboard() {
  const user = getCurrentUser();
  if (user.role === 'admin') {
    window.location.href = '../admin/dashboard.html';
  } else {
    window.location.href = '../user/dashboard.html';
  }
}

// Setup tab switching
function setupTabs() {
  const tabs = document.querySelectorAll('.auth-tab');
  
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      switchTab(tab.dataset.tab);
    });
  });
}

// Switch between login and register tabs
function switchTab(tabName) {
  // Update tabs
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });
  
  // Update forms
  document.querySelectorAll('.auth-form').forEach(form => {
    form.classList.remove('active');
  });
  
  document.getElementById(`${tabName}-form`).classList.add('active');
  
  // Clear alert
  hideAlert();
}

// Setup form submissions
function setupForms() {
  // Login form
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  
  // Register form
  document.getElementById('register-form').addEventListener('submit', handleRegister);
}

// Handle login
async function handleLogin(e) {
  e.preventDefault();
  
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  
  if (!email || !password) {
    showAuthAlert('Please fill in all fields', 'danger');
    return;
  }
  
  try {
    const response = await login(email, password);
    
    // Check if user is banned
    if (response.user && !response.user.isActive) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      showAuthAlert('Your account has been suspended. Please contact support.', 'danger');
      return;
    }
    
    showAuthAlert('Login successful! Redirecting...', 'success');
    
    setTimeout(() => {
      redirectToDashboard();
    }, 1000);
    
  } catch (error) {
    showAuthAlert('Invalid email or password', 'danger');
  }
}

// Handle registration
async function handleRegister(e) {
  e.preventDefault();
  
  const firstName = document.getElementById('register-firstname').value.trim();
  const lastName = document.getElementById('register-lastname').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  const confirmPassword = document.getElementById('register-confirm').value;
  
  // Validation
  if (!firstName || !lastName || !email || !password || !confirmPassword) {
    showAuthAlert('Please fill in all fields', 'danger');
    return;
  }
  
  if (password.length < 6) {
    showAuthAlert('Password must be at least 6 characters', 'danger');
    return;
  }
  
  if (password !== confirmPassword) {
    showAuthAlert('Passwords do not match', 'danger');
    return;
  }
  
  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    showAuthAlert('Please enter a valid email address', 'danger');
    return;
  }
  
  try {
    await register({
      email,
      password,
      firstName,
      lastName
    });
    
    showAuthAlert('Account created successfully! Redirecting...', 'success');
    
    setTimeout(() => {
      redirectToDashboard();
    }, 1000);
    
  } catch (error) {
    if (error.message.includes('Email already exists')) {
      showAuthAlert('An account with this email already exists', 'danger');
    } else {
      showAuthAlert('Registration failed. Please try again.', 'danger');
    }
  }
}

// Show alert message
function showAuthAlert(message, type) {
  const alertDiv = document.getElementById('auth-alert');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.textContent = message;
  alertDiv.classList.remove('hidden');
}

// Hide alert message
function hideAlert() {
  const alertDiv = document.getElementById('auth-alert');
  alertDiv.classList.add('hidden');
}
