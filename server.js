const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 8080;

const uploadsDir = path.join(__dirname, 'public', 'uploads');
const dataDir = path.join(__dirname, 'data');

if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const ordersFile = path.join(dataDir, 'pedidos.json');
if (!fs.existsSync(ordersFile)) {
  fs.writeFileSync(ordersFile, JSON.stringify([], null, 2), 'utf8');
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `receita-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', app: 'farmacia-souza' });
});

app.get('/api/pedidos', (req, res) => {
  try {
    const pedidos = JSON.parse(fs.readFileSync(ordersFile, 'utf8'));
    res.json(pedidos.reverse());
  } catch (err) {
    res.json([]);
  }
});

app.post('/api/pedidos', upload.single('receita'), (req, res) => {
  try {
    const pedidos = JSON.parse(fs.readFileSync(ordersFile, 'utf8'));
    const itens = JSON.parse(req.body.itens || '[]');

    const novoPedido = {
      id: `PED-${String(pedidos.length + 1).padStart(4, '0')}`,
      data: new Date().toLocaleString('pt-BR', { timeZone: 'America/Recife' }),
      cliente: req.body.cliente || 'Cliente',
      telefone: req.body.telefone || '',
      entrega: req.body.entrega || 'Entrega',
      endereco: req.body.endereco || 'Retirada na loja',
      pagamento: req.body.pagamento || 'Pix',
      observacoes: req.body.observacoes || '',
      itens,
      total: parseFloat(req.body.total || '0'),
      receitaUrl: req.file ? `/uploads/${req.file.filename}` : null,
      receitaNome: req.file ? req.file.originalname : null,
      status: 'Novo'
    };

    pedidos.push(novoPedido);
    fs.writeFileSync(ordersFile, JSON.stringify(pedidos, null, 2), 'utf8');

    res.status(201).json({ sucesso: true, pedido: novoPedido });
  } catch (err) {
    res.status(500).json({ sucesso: false, erro: 'Erro ao registrar pedido.' });
  }
});

app.patch('/api/pedidos/:id/status', (req, res) => {
  try {
    const pedidos = JSON.parse(fs.readFileSync(ordersFile, 'utf8'));
    const idx = pedidos.findIndex(p => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ erro: 'Pedido não encontrado' });

    pedidos[idx].status = req.body.status || pedidos[idx].status;
    fs.writeFileSync(ordersFile, JSON.stringify(pedidos, null, 2), 'utf8');
    res.json({ sucesso: true, pedido: pedidos[idx] });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao atualizar status' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Farmácia Souza rodando na porta ${PORT}`);
});
