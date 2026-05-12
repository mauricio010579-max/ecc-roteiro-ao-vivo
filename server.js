const express = require('express');
const http    = require('http');
const WebSocket = require('ws');
const path    = require('path');

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

let globalState = { done: {}, lastUpdate: null };

app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

wss.on('connection', (ws) => {
  console.log(`[WS] Cliente conectado. Total: ${wss.clients.size}`);
  ws.send(JSON.stringify({ type: 'init', state: globalState, clients: wss.clients.size }));

  ws.on('message', (raw) => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === 'update') {
      globalState.done       = msg.done;
      globalState.lastUpdate = Date.now();
      const broadcast = JSON.stringify({ type: 'update', state: globalState, clients: wss.clients.size });
      wss.clients.forEach((client) => {
        if (client !== ws && client.readyState === WebSocket.OPEN) client.send(broadcast);
      });
    }
    if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong', clients: wss.clients.size }));
  });

  ws.on('close', () => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN)
        client.send(JSON.stringify({ type: 'clients', clients: wss.clients.size }));
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('');
  console.log('  ✦ 11º ECC – Servidor ao Vivo rodando!');
  console.log(`  Acesse: http://localhost:${PORT}`);
  console.log('');
});
