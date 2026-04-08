async function loadCart() {
    try {
        const cart = await fetchWithAuth('/api/cart');
        const container = document.getElementById('cart-items');
        const totalSpan = document.getElementById('cart-total');
        
        if (cart.length === 0) {
            container.innerHTML = '<p style="text-align: center; padding: 2rem;">Корзина пуста</p>';
            totalSpan.textContent = '0';
            return;
        }
        
        let total = 0;
        container.innerHTML = cart.map(item => {
            const itemTotal = item.price * item.quantity;
            total += itemTotal;
            return `
                <div class="cart-item">
                    <div class="cart-item-image">
                        <img src="${item.image}" alt="${item.name}">
                    </div>
                    <div class="cart-item-details">
                        <h3>${item.name}</h3>
                        <div class="cart-item-price">${item.price.toLocaleString()} руб.</div>
                        <div class="cart-item-quantity">
                            <button class="quantity-btn decrease-quantity" data-id="${item.id}">-</button>
                            <span>${item.quantity} шт.</span>
                            <button class="quantity-btn increase-quantity" data-id="${item.id}">+</button>
                        </div>
                    </div>
                    <button class="btn remove-from-cart" data-id="${item.id}" style="background: var(--danger);">Удалить</button>
                </div>
            `;
        }).join('');
        
        totalSpan.textContent = total.toLocaleString();
        
        document.querySelectorAll('.decrease-quantity').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = btn.dataset.id;
                const item = cart.find(i => i.id == productId);
                const newQuantity = item.quantity - 1;
                await fetch('/api/cart/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ productId, quantity: newQuantity }),
                    credentials: 'include'
                });
                loadCart();
                updateCartCount();
            });
        });
        
        document.querySelectorAll('.increase-quantity').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = btn.dataset.id;
                const item = cart.find(i => i.id == productId);
                const newQuantity = item.quantity + 1;
                await fetch('/api/cart/update', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ productId, quantity: newQuantity }),
                    credentials: 'include'
                });
                loadCart();
                updateCartCount();
            });
        });
        
        document.querySelectorAll('.remove-from-cart').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const productId = btn.dataset.id;
                await fetch('/api/cart/remove', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ productId }),
                    credentials: 'include'
                });
                loadCart();
                updateCartCount();
            });
        });
    } catch(e) {
        showNotification('Ошибка загрузки корзины', 'error');
    }
}

document.getElementById('checkout-btn')?.addEventListener('click', async () => {
    try {
        const result = await fetchWithAuth('/api/orders', { method: 'POST' });
        showNotification(result.message, 'success');
        loadCart();
        updateCartCount();
        window.location.href = '/';
    } catch(e) {
        showNotification(e.message, 'error');
    }
});

loadCart();