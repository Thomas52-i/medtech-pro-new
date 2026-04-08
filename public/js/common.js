function showNotification(message, type) {
    const notif = document.getElementById('notification');
    if (!notif) return;
    notif.textContent = message;
    notif.className = `notification ${type}`;
    setTimeout(() => notif.classList.add('show'), 10);
    setTimeout(() => notif.classList.remove('show'), 3000);
}

async function fetchWithAuth(url, options = {}) {
    const res = await fetch(url, { ...options, credentials: 'include' });
    if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.error || 'Ошибка запроса');
    }
    return res.json();
}

async function updateCartCount() {
    try {
        const cart = await fetchWithAuth('/api/cart');
        const count = cart.reduce((sum, item) => sum + item.quantity, 0);
        const cartCountSpan = document.getElementById('cart-count');
        if (cartCountSpan) cartCountSpan.textContent = count;
    } catch(e) { console.error(e); }
}

async function updateAuthUI() {
    try {
        const user = await fetchWithAuth('/api/me');
        const loginBtn = document.getElementById('login-btn');
        const registerBtn = document.getElementById('register-btn');
        const logoutBtn = document.getElementById('logout-btn');
        const adminBtn = document.getElementById('admin-btn');
        let profileLink = document.getElementById('profile-link');
        
        if (loginBtn) loginBtn.style.display = 'none';
        if (registerBtn) registerBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'inline-block';
        
        // Показываем админ-кнопку только для админа
        if (adminBtn) {
            if (user.role === 'admin') adminBtn.style.display = 'inline-block';
            else adminBtn.style.display = 'none';
        }
        
        // Ссылка на личный кабинет (для всех авторизованных)
        if (!profileLink && user.role !== 'admin') {
            const authDiv = document.querySelector('.auth-buttons');
            const link = document.createElement('a');
            link.id = 'profile-link';
            link.href = '/profile';
            link.style.cssText = 'color: white; margin-right: 10px; text-decoration: none; display: inline-flex; align-items: center; gap: 5px;';
            link.innerHTML = '<i class="fas fa-user"></i> Личный кабинет';
            // Вставляем перед кнопкой выхода
            if (logoutBtn) authDiv.insertBefore(link, logoutBtn);
            else authDiv.appendChild(link);
            profileLink = link;
        } else if (profileLink && user.role === 'admin') {
            profileLink.style.display = 'none';
        } else if (profileLink) {
            profileLink.style.display = 'inline-flex';
        }
    } catch(e) {
        // Не авторизован
        const loginBtn = document.getElementById('login-btn');
        const registerBtn = document.getElementById('register-btn');
        const logoutBtn = document.getElementById('logout-btn');
        const adminBtn = document.getElementById('admin-btn');
        const profileLink = document.getElementById('profile-link');
        if (loginBtn) loginBtn.style.display = 'inline-block';
        if (registerBtn) registerBtn.style.display = 'inline-block';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (adminBtn) adminBtn.style.display = 'none';
        if (profileLink) profileLink.style.display = 'none';
    }
}

document.getElementById('login-btn')?.addEventListener('click', () => {
    window.location.href = '/login';
});

document.getElementById('register-btn')?.addEventListener('click', () => {
    window.location.href = '/register';
});

document.getElementById('logout-btn')?.addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    window.location.href = '/';
});

document.getElementById('admin-btn')?.addEventListener('click', () => {
    window.location.href = '/admin';
});

document.addEventListener('DOMContentLoaded', () => {
    updateCartCount();
    updateAuthUI();
});