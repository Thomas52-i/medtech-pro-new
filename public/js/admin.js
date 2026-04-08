// admin.js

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

async function loadAdminStats() {
    try {
        const stats = await fetchWithAuth('/api/admin/stats');
        const totalProducts = document.getElementById('total-products');
        const totalOrders = document.getElementById('total-orders');
        const totalUsers = document.getElementById('total-users');
        const totalRevenue = document.getElementById('total-revenue');
        if (totalProducts) totalProducts.textContent = stats.products;
        if (totalOrders) totalOrders.textContent = stats.orders;
        if (totalUsers) totalUsers.textContent = stats.users;
        if (totalRevenue) totalRevenue.textContent = stats.revenue.toLocaleString() + ' руб.';
    } catch(e) {
        console.error(e);
        showNotification('Ошибка загрузки статистики', 'error');
    }
}

async function loadAdminProducts() {
    try {
        const products = await fetchWithAuth('/api/admin/products');
        const table = document.getElementById('admin-products-table');
        if (!table) return;
        table.innerHTML = '';
        for (const p of products) {
            const row = table.insertRow();
            row.insertCell(0).textContent = p.id;
            row.insertCell(1).textContent = p.name;
            row.insertCell(2).textContent = p.category;
            row.insertCell(3).textContent = p.price.toLocaleString() + ' руб.';
            const actionsCell = row.insertCell(4);
            const editBtn = document.createElement('button');
            editBtn.textContent = 'Редактировать';
            editBtn.className = 'btn';
            editBtn.style.cssText = 'padding: 0.3rem 0.6rem; margin-right: 0.5rem; background: var(--secondary);';
            editBtn.onclick = () => showEditModal(p);
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = 'Удалить';
            deleteBtn.className = 'btn';
            deleteBtn.style.cssText = 'padding: 0.3rem 0.6rem; background: var(--danger);';
            deleteBtn.onclick = async () => {
                if (confirm('Удалить товар?')) {
                    try {
                        await fetch(`/api/admin/products/${p.id}`, { method: 'DELETE', credentials: 'include' });
                        loadAdminProducts();
                        loadAdminStats();
                        showNotification('Товар удалён', 'success');
                    } catch(e) {
                        showNotification('Ошибка удаления', 'error');
                    }
                }
            };
            actionsCell.appendChild(editBtn);
            actionsCell.appendChild(deleteBtn);
        }
    } catch(e) {
        console.error(e);
        showNotification('Ошибка загрузки товаров', 'error');
    }
}

function showEditModal(product) {
    const specsValue = product.specs ? JSON.parse(product.specs).join('\n') : '';
    const featuresValue = product.features ? JSON.parse(product.features).join('\n') : '';
    const modal = document.createElement('div');
    modal.id = 'edit-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000;';
    modal.innerHTML = `
        <div style="background: white; padding: 2rem; border-radius: 8px; width: 90%; max-width: 600px;">
            <h3 style="margin-bottom: 1rem;">Редактировать товар</h3>
            <form id="edit-product-form">
                <div class="form-group">
                    <label>Название</label>
                    <input type="text" id="edit-name" class="form-control" value="${product.name.replace(/"/g, '&quot;')}">
                </div>
                <div class="form-group">
                    <label>Цена (руб.)</label>
                    <input type="number" id="edit-price" class="form-control" step="0.01" min="0.01" value="${product.price}">
                </div>
                <div class="form-group">
                    <label>Категория</label>
                    <select id="edit-category" class="form-control">
                        <option value="diagnostic" ${product.category === 'diagnostic' ? 'selected' : ''}>Диагностическое</option>
                        <option value="reanimation" ${product.category === 'reanimation' ? 'selected' : ''}>Реанимационное</option>
                        <option value="surgical" ${product.category === 'surgical' ? 'selected' : ''}>Хирургическое</option>
                        <option value="laboratory" ${product.category === 'laboratory' ? 'selected' : ''}>Лабораторное</option>
                        <option value="sterilization" ${product.category === 'sterilization' ? 'selected' : ''}>Стерилизация</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>URL изображения</label>
                    <input type="text" id="edit-image" class="form-control" value="${product.image || ''}">
                </div>
                <div class="form-group">
                    <label>Описание</label>
                    <textarea id="edit-description" class="form-control" rows="3">${product.description || ''}</textarea>
                </div>
                <div class="form-group">
                    <label>Технические характеристики (каждая с новой строки)</label>
                    <textarea id="edit-specs" class="form-control" rows="4">${specsValue}</textarea>
                </div>
                <div class="form-group">
                    <label>Ключевые особенности (каждая с новой строки)</label>
                    <textarea id="edit-features" class="form-control" rows="4">${featuresValue}</textarea>
                </div>
                <div style="display: flex; gap: 1rem; margin-top: 1rem;">
                    <button type="submit" class="btn">Сохранить</button>
                    <button type="button" id="close-modal" class="btn btn-outline">Отмена</button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
    
    document.getElementById('edit-product-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const specsText = document.getElementById('edit-specs').value;
        const featuresText = document.getElementById('edit-features').value;
        const updatedProduct = {
            name: document.getElementById('edit-name').value,
            price: parseFloat(document.getElementById('edit-price').value),
            category: document.getElementById('edit-category').value,
            image: document.getElementById('edit-image').value,
            description: document.getElementById('edit-description').value,
            specs: specsText.split(/\r?\n/).filter(s => s.trim() !== ''),
            features: featuresText.split(/\r?\n/).filter(f => f.trim() !== '')
        };
        if (updatedProduct.price <= 0) {
            showNotification('Цена должна быть больше 0', 'error');
            return;
        }
        try {
            await fetch(`/api/admin/products/${product.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedProduct),
                credentials: 'include'
            });
            modal.remove();
            loadAdminProducts();
            loadAdminStats();
            showNotification('Товар обновлён', 'success');
        } catch(e) {
            showNotification('Ошибка обновления', 'error');
        }
    });
    
    document.getElementById('close-modal').addEventListener('click', () => {
        modal.remove();
    });
}

function showAddModal() {
    const modal = document.createElement('div');
    modal.id = 'add-modal';
    modal.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000;';
    modal.innerHTML = `
        <div style="background: white; padding: 2rem; border-radius: 8px; width: 90%; max-width: 600px;">
            <h3>Добавить новый товар</h3>
            <form id="add-product-form">
                <div class="form-group">
                    <label>Название</label>
                    <input type="text" id="add-name" class="form-control" required>
                </div>
                <div class="form-group">
                    <label>Цена (руб.)</label>
                    <input type="number" id="add-price" class="form-control" step="0.01" min="0.01" required>
                </div>
                <div class="form-group">
                    <label>Категория</label>
                    <select id="add-category" class="form-control">
                        <option value="diagnostic">Диагностическое</option>
                        <option value="reanimation">Реанимационное</option>
                        <option value="surgical">Хирургическое</option>
                        <option value="laboratory">Лабораторное</option>
                        <option value="sterilization">Стерилизация</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>URL изображения</label>
                    <input type="text" id="add-image" class="form-control">
                </div>
                <div class="form-group">
                    <label>Описание</label>
                    <textarea id="add-description" class="form-control" rows="3"></textarea>
                </div>
                <div class="form-group">
                    <label>Технические характеристики (каждая с новой строки)</label>
                    <textarea id="add-specs" class="form-control" rows="4"></textarea>
                </div>
                <div class="form-group">
                    <label>Ключевые особенности (каждая с новой строки)</label>
                    <textarea id="add-features" class="form-control" rows="4"></textarea>
                </div>
                <div style="display: flex; gap: 1rem; margin-top: 1rem;">
                    <button type="submit" class="btn">Добавить</button>
                    <button type="button" id="close-add-modal" class="btn btn-outline">Отмена</button>
                </div>
            </form>
        </div>
    `;
    document.body.appendChild(modal);
    
    document.getElementById('close-add-modal').addEventListener('click', () => modal.remove());
    
    document.getElementById('add-product-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const specsText = document.getElementById('add-specs').value;
        const featuresText = document.getElementById('add-features').value;
        const newProduct = {
            name: document.getElementById('add-name').value,
            price: parseFloat(document.getElementById('add-price').value),
            category: document.getElementById('add-category').value,
            image: document.getElementById('add-image').value,
            description: document.getElementById('add-description').value,
            specs: specsText.split(/\r?\n/).filter(s => s.trim() !== ''),
            features: featuresText.split(/\r?\n/).filter(f => f.trim() !== '')
        };
        if (newProduct.price <= 0) {
            showNotification('Цена должна быть больше 0', 'error');
            return;
        }
        try {
            const response = await fetch('/api/admin/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newProduct),
                credentials: 'include'
            });
            if (!response.ok) throw new Error((await response.json()).error);
            showNotification('Товар добавлен', 'success');
            modal.remove();
            loadAdminProducts();
            loadAdminStats();
        } catch(e) {
            showNotification('Ошибка добавления: ' + e.message, 'error');
        }
    });
}

async function loadAdminOrders() {
    try {
        const orders = await fetchWithAuth('/api/admin/orders');
        const table = document.getElementById('admin-orders-table');
        if (!table) return;
        table.innerHTML = '';
        for (const order of orders) {
            const row = table.insertRow();
            row.insertCell(0).textContent = '#' + order.id;
            row.insertCell(1).textContent = order.user_name;
            row.insertCell(2).textContent = order.total.toLocaleString() + ' руб.';
            const statusCell = row.insertCell(3);
            const select = document.createElement('select');
            select.className = 'form-control';
            select.style.padding = '0.3rem';
            select.innerHTML = `
                <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>В обработке</option>
                <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Отправлен</option>
                <option value="completed" ${order.status === 'completed' ? 'selected' : ''}>Завершен</option>
            `;
            select.onchange = async () => {
                try {
                    await fetch(`/api/admin/orders/${order.id}/status`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: select.value }),
                        credentials: 'include'
                    });
                    showNotification('Статус обновлён', 'success');
                } catch(e) {
                    showNotification('Ошибка', 'error');
                }
            };
            statusCell.appendChild(select);
            row.insertCell(4).textContent = new Date(order.date).toLocaleString();
        }
    } catch(e) {
        console.error(e);
    }
}

async function loadAdminUsers() {
    try {
        const users = await fetchWithAuth('/api/admin/users');
        const table = document.getElementById('admin-users-table');
        if (!table) return;
        table.innerHTML = '';
        for (const user of users) {
            const row = table.insertRow();
            row.insertCell(0).textContent = user.id;
            row.insertCell(1).textContent = user.name;
            row.insertCell(2).textContent = user.email;
            row.insertCell(3).textContent = user.role === 'admin' ? 'Администратор' : 'Пользователь';
            row.insertCell(4).textContent = user.registered;
        }
    } catch(e) {
        console.error(e);
    }
}

async function loadSettings() {
    try {
        const settings = await fetchWithAuth('/api/admin/settings');
        document.getElementById('site-name').value = settings.site_name || 'MedTech Pro';
        document.getElementById('site-email').value = settings.site_email || '';
        document.getElementById('currency').value = settings.currency || 'RUB';
    } catch(e) {
        console.error('Ошибка загрузки настроек', e);
    }
}

// Добавление товара через модальное окно
const addProductBtn = document.getElementById('add-product-btn');
if (addProductBtn) {
    addProductBtn.addEventListener('click', () => {
        showAddModal();
    });
}

// Сохранение настроек
const settingsForm = document.getElementById('admin-settings-form');
if (settingsForm) {
    settingsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newSettings = {
            site_name: document.getElementById('site-name').value,
            site_email: document.getElementById('site-email').value,
            currency: document.getElementById('currency').value
        };
        try {
            await fetch('/api/admin/settings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSettings),
                credentials: 'include'
            });
            showNotification('Настройки сохранены', 'success');
        } catch(e) {
            showNotification('Ошибка сохранения настроек', 'error');
        }
    });
}

// Навигация по разделам админки
const adminNavs = document.querySelectorAll('.admin-nav');
if (adminNavs.length) {
    adminNavs.forEach(nav => {
        nav.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = nav.getAttribute('data-section');
            document.querySelectorAll('.admin-section').forEach(section => {
                section.classList.remove('active');
            });
            const activeSection = document.getElementById(sectionId);
            if (activeSection) activeSection.classList.add('active');
            adminNavs.forEach(n => n.classList.remove('active'));
            nav.classList.add('active');
        });
    });
}

// Инициализация всех модулей
loadAdminStats();
loadAdminProducts();
loadAdminOrders();
loadAdminUsers();
loadSettings();