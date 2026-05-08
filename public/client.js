const socket = io();

let productsMap = {}; // store product data locally

socket.on('productsUpdate', (products) => {
    productsMap = {};
    products.forEach(p => { productsMap[p.id] = p; });
    renderProducts(products);
});

socket.on('bidSuccess', ({ productId, newBid }) => {
    showTemporaryMessage(productId, `✅ Bid accepted! New bid: $${newBid}`, 'success');
});

socket.on('bidError', ({ productId, message }) => {
    showTemporaryMessage(productId, `❌ ${message}`, 'error');
});

function placeBid(productId) {
    const input = document.getElementById(`bid-${productId}`);
    const bidAmount = parseFloat(input.value);
    if (isNaN(bidAmount)) return;
    
    socket.emit('placeBid', { productId, bidAmount });
    input.value = '';
}

function renderProducts(products) {
    const container = document.getElementById('productsContainer');
    container.innerHTML = products.map(product => {
        const isActive = product.active;
        const remainingMs = Math.max(0, product.endTime - Date.now());
        const minutes = Math.floor(remainingMs / 60000);
        const seconds = Math.floor((remainingMs % 60000) / 1000);
        const timeStr = isActive ? `${minutes}m ${seconds}s` : 'Auction ended';
        
        return `
            <div class="product-card" id="card-${product.id}">
                <div class="product-title">${escapeHtml(product.name)} 
                    ${!isActive ? '<span class="ended-badge">ENDED</span>' : ''}
                </div>
                <div class="description">${escapeHtml(product.description)}</div>
                <div class="current-bid">💰 Current bid: $${product.currentBid.toFixed(2)}</div>
                <div class="bid-count">📊 Total bids: ${product.bidCount}</div>
                <div class="timer">⏱️ ${timeStr}</div>
                <div class="bid-form">
                    <input type="number" step="0.01" id="bid-${product.id}" class="bid-input" 
                           placeholder="Your bid (min $${(product.currentBid + 0.01).toFixed(2)})" ${!isActive ? 'disabled' : ''}>
                    <button class="bid-btn" onclick="placeBid('${product.id}')" ${!isActive ? 'disabled' : ''}>
                        Place bid
                    </button>
                </div>
                <div id="msg-${product.id}" class="error-msg"></div>
            </div>
        `;
    }).join('');
    
    // Real‑time timer updates (every second)
    const timerInterval = setInterval(() => {
        let needsReRender = false;
        for (let p of products) {
            if (p.active && Date.now() >= p.endTime) {
                needsReRender = true;
                break;
            }
        }
        if (needsReRender) {
            clearInterval(timerInterval);
            socket.emit('requestUpdate'); // optional; backend already broadcasts automatically
        } else {
            // Update only the displayed timers without full re‑render
            for (let p of products) {
                const timerDiv = document.querySelector(`#card-${p.id} .timer`);
                if (timerDiv && p.active) {
                    const remaining = Math.max(0, p.endTime - Date.now());
                    const mins = Math.floor(remaining / 60000);
                    const secs = Math.floor((remaining % 60000) / 1000);
                    timerDiv.innerHTML = `⏱️ ${mins}m ${secs}s`;
                }
            }
        }
    }, 1000);
}

function showTemporaryMessage(productId, msg, type) {
    const msgDiv = document.getElementById(`msg-${productId}`);
    if (!msgDiv) return;
    msgDiv.innerHTML = `<span class="${type === 'success' ? 'success-msg' : 'error-msg'}">${msg}</span>`;
    setTimeout(() => { msgDiv.innerHTML = ''; }, 3000);
}

function escapeHtml(str) {
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}