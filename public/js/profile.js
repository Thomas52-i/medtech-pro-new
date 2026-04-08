// profile.js

const statusMap = {
    pending: 'В обработке',
    shipped: 'Отправлен',
    completed: 'Завершён'
};

async function loadUserInfo() {
    try {
        const user = await fetchWithAuth('/api/me');
        document.getElementById('user-name').textContent = user.name;
        document.getElementById('user-email').textContent = user.email;
    } catch(e) {
        // если не авторизован – перенаправим на логин
        window.location.href = '/login';
    }
}

async function loadUserOrders() {
    try {
        const orders = await fetchWithAuth('/api/user/orders');
        const container = document.getElementById('orders-list');
        if (!container) return;
        
        if (orders.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 3rem; background: var(--light); border-radius: var(--radius);">
                    <i class="fas fa-shopping-bag" style="font-size: 4rem; color: var(--gray); margin-bottom: 1rem;"></i>
                    <p style="color: var(--gray);">У вас пока нет заказов</p>
                    <a href="/catalog" class="btn" style="margin-top: 1rem;">Перейти в каталог</a>
                </div>
            `;
            return;
        }
        
        container.innerHTML = orders.map(order => {
            let items = [];
            try {
                items = JSON.parse(order.items);
            } catch(e) { items = []; }
            
            return `
                <div class="order-card" style="background: var(--light); border-radius: var(--radius); padding: 1.5rem; margin-bottom: 1.5rem; box-shadow: var(--shadow);">
                    <div style="display: flex; justify-content: space-between; flex-wrap: wrap; align-items: center; margin-bottom: 1rem;">
                        <h3 style="color: var(--primary);">Заказ #${order.id}</h3>
                        <span class="status-badge status-${order.status}" style="background: ${getStatusColor(order.status)}; color: white; padding: 0.3rem 1rem; border-radius: 20px;">
                            ${statusMap[order.status] || order.status}
                        </span>
                    </div>
                    <div style="margin-bottom: 0.5rem;">
                        <i class="fas fa-calendar-alt"></i> <strong>Дата:</strong> ${new Date(order.date).toLocaleString()}
                    </div>
                    <div style="margin-bottom: 1rem;">
                        <i class="fas fa-ruble-sign"></i> <strong>Сумма:</strong> ${Number(order.total).toLocaleString()} руб.
                    </div>
                    <details>
                        <summary style="cursor: pointer; color: var(--primary); font-weight: 500;">
                            <i class="fas fa-list"></i> Состав заказа
                        </summary>
                        <div style="margin-top: 1rem; padding-left: 1rem;">
                            ${items.map(item => `
                                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #ddd; padding: 0.5rem 0;">
                                    <span>${item.name}</span>
                                    <span>${item.quantity} шт. x ${item.price.toLocaleString()} руб.</span>
                                    <span><strong>${(item.price * item.quantity).toLocaleString()} руб.</strong></span>
                                </div>
                            `).join('')}
                        </div>
                    </details>
                </div>
            `;
        }).join('');
    } catch(e) {
        showNotification('Ошибка загрузки заказов', 'error');
        console.error(e);
    }
}

function getStatusColor(status) {
    switch(status) {
        case 'pending': return '#ffc107';
        case 'shipped': return '#17a2b8';
        case 'completed': return '#28a745';
        default: return '#6c757d';
    }
}

// Запуск
document.addEventListener('DOMContentLoaded', () => {
    loadUserInfo();
    loadUserOrders();
});