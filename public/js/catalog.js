async function loadCatalog() {
    try {
        const products = await fetchWithAuth('/api/products');
        const container = document.getElementById('catalog-products');
        container.innerHTML = products.map(p => `
            <div class="product-card">
                <div class="product-image"><img src="${p.image}" alt="${p.name}"></div>
                <div class="product-info">
                    <h3>${p.name}</h3>
                    <div class="product-price">${p.price.toLocaleString()} руб.</div>
                    <div class="product-actions">
                        <button class="btn add-to-cart" data-id="${p.id}">В корзину</button>
                        <button class="btn btn-outline view-details" data-id="${p.id}">Подробнее</button>
                    </div>
                </div>
            </div>
        `).join('');
        attachCartEvents();
        attachDetailEvents();
    } catch(e) {
        showNotification('Ошибка загрузки каталога', 'error');
    }
}

function attachCartEvents() {
    document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const productId = btn.dataset.id;
            await fetch('/api/cart/add', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ productId, quantity: 1 }),
                credentials: 'include'
            });
            showNotification('Товар добавлен в корзину', 'success');
            updateCartCount();
        });
    });
}

function attachDetailEvents() {
    document.querySelectorAll('.view-details').forEach(btn => {
        btn.addEventListener('click', () => {
            window.location.href = `/product/${btn.dataset.id}`;
        });
    });
}

loadCatalog();