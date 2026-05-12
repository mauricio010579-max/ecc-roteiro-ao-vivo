// ════════════════════════════════════════════════════════════
//  11º ECC – Servidor de Sincronização em Tempo Real
//  Stack: Express (HTTP) + ws (WebSocket)
// ════════════════════════════════════════════════════════════
const express = require('express');
const http    = require('http');
const WebSocket = require('ws');
const path    = require('path');

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

// ── Estado global compartilhado ──────────────────────────────
let globalState = {
  done: {},          // { "idx": true/false }
  lastUpdate: null,  // timestamp da última mudança
  updatedBy: null,   // quem atualizou
};

// ── Servir o HTML estático ───────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── WebSocket: sincronização em tempo real ───────────────────
wss.on('connection', (ws) => {
  console.log(`[WS] Cliente conectado. Total: ${wss.clients.size}`);

  // Enviar estado atual para o novo cliente
  ws.send(JSON.stringify({
    type: 'init',
    state: globalState,
    clients: wss.clients.size,
  }));

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'update') {
      // Atualizar estado global
      globalState.done       = msg.done;
      globalState.lastUpdate = Date.now();
      globalState.updatedBy  = msg.role;

      // Broadcast para TODOS os outros clientes
      const broadcast = JSON.stringify({
        type: 'update',
        state: globalState,
        clients: wss.clients.size,
      });

      wss.clients.forEach((client) => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          client.send(broadcast);
        }
      });

      console.log(`[SYNC] Estado atualizado por ${msg.role}. Done: ${Object.values(msg.done).filter(Boolean).length} itens`);
    }

    if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong', clients: wss.clients.size }));
    }
  });

  ws.on('close', () => {
    console.log(`[WS] Cliente desconectado. Total: ${wss.clients.size}`);
    // Avisar os demais sobre mudança no nº de clientes
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({ type: 'clients', clients: wss.clients.size }));
      }
    });
  });

  ws.on('error', (err) => console.error('[WS] Erro:', err.message));
});

// ── Iniciar servidor ─────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('');
  console.log('  ✦ ══════════════════════════════════════ ✦');
  console.log('      11º ECC – Servidor ao Vivo rodando!');
  console.log(`      Acesse: http://localhost:${PORT}`);
  console.log('  ✦ ══════════════════════════════════════ ✦');
  console.log('');
});
