const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// Auction state – start with ONE product
let products = [
  {
    id: 'p1',
    name: 'Vintage Watch',
    description: 'Rare 1960s automatic watch, restored.',
    currentBid: 125.00,
    bidCount: 3,
    endTime: Date.now() + 5 * 60 * 1000, // 5 minutes from server start
    active: true
  }
];

// Helper: broadcast updated product list to all clients
function broadcastProducts() {
  io.emit('productsUpdate', products);
}

// Timer interval: check expired auctions every second
setInterval(() => {
  let changed = false;
  products = products.map(p => {
    if (p.active && Date.now() >= p.endTime) {
      changed = true;
      return { ...p, active: false };
    }
    return p;
  });
  if (changed) broadcastProducts();
}, 1000);

io.on('connection', (socket) => {
  console.log('New client connected');
  
  // Send current products to newly connected client
  socket.emit('productsUpdate', products);
  
  // Handle bid attempt
  socket.on('placeBid', ({ productId, bidAmount }) => {
    const product = products.find(p => p.id === productId);
    if (!product || !product.active) {
      socket.emit('bidError', { productId, message: 'Auction ended or invalid product.' });
      return;
    }
    
    if (bidAmount > product.currentBid) {
      product.currentBid = bidAmount;
      product.bidCount += 1;
      broadcastProducts(); // real‑time update to everyone
      socket.emit('bidSuccess', { productId, newBid: bidAmount });
    } else {
      socket.emit('bidError', { productId, message: `Bid must be higher than $${product.currentBid}` });
    }
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`Auction server running on http://localhost:${PORT}`);
});