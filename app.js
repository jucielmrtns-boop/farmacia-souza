document.addEventListener('DOMContentLoaded', () => {
  const cfg = window.FARMACIA_CONFIG;
  let carrinho = [];
  let arquivoReceita = null;

  document.getElementById('farmaciaNome').textContent = cfg.nome;
  document.getElementById('farmaciaSlogan').textContent = cfg.slogan;
  document.getElementById('footerNome').textContent = cfg.nome;
  document.getElementById('footerHorario').textContent = cfg.horario;

  const formatarMoeda = (val) => val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Popular categorias
  const catSelect = document.getElementById('categoriaSelect');
  const categorias = ['Todos', ...new Set(cfg.produtos.map(p => p.categoria))];
  categorias.forEach(cat => {
    if (cat === 'Todos') return;
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    catSelect.appendChild(opt);
  });

  // Renderizar produtos
  const grid = document.getElementById('produtosGrid');
  function renderProdutos() {
    const termo = document.getElementById('buscaInput').value.toLowerCase();
    const cat = catSelect.value;

    const filtrados = cfg.produtos.filter(p => {
      const matchCat = cat === 'Todos' || p.categoria === cat;
      const matchTexto = p.nome.toLowerCase().includes(termo) || p.desc.toLowerCase().includes(termo);
      return matchCat && matchTexto;
    });

    grid.innerHTML = filtrados.map(p => `
      <div class="product-card">
        <div>
          <span class="product-cat">${p.categoria}</span>
          ${p.receita ? '<br><span class="badge-receita">Exige Receita</span>' : ''}
          <h4>${p.nome}</h4>
          <p class="product-desc">${p.desc}</p>
        </div>
        <div class="product-bottom">
          <span class="price">${formatarMoeda(p.preco)}</span>
          <button type="button" class="btn-add" onclick="adicionarCarrinho(${p.id})">+ Adicionar</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('buscaInput').addEventListener('input', renderProdutos);
  catSelect.addEventListener('change', renderProdutos);
  renderProdutos();

  // Funções do Carrinho
  window.adicionarCarrinho = (id) => {
    const prod = cfg.produtos.find(p => p.id === id);
    if (!prod) return;
    const existente = carrinho.find(item => item.id === id);
    if (existente) {
      existente.qtd += 1;
    } else {
      carrinho.push({ ...prod, qtd: 1 });
    }
    atualizarCarrinho();
  };

  window.alterarQtd = (id, delta) => {
    const idx = carrinho.findIndex(item => item.id === id);
    if (idx === -1) return;
    carrinho[idx].qtd += delta;
    if (carrinho[idx].qtd <= 0) carrinho.splice(idx, 1);
    atualizarCarrinho();
  };

  function atualizarCarrinho() {
    const totalItens = carrinho.reduce((acc, i) => acc + i.qtd, 0);
    document.getElementById('cartCount').textContent = totalItens;

    const listEl = document.getElementById('cartItemsList');
    if (carrinho.length === 0) {
      listEl.innerHTML = '<p class="empty-msg">Nenhum medicamento adicionado ainda. Você também pode enviar apenas a receita.</p>';
    } else {
      listEl.innerHTML = carrinho.map(item => `
        <div class="cart-item">
          <div>
            <strong>${item.nome}</strong><br>
            <small>${formatarMoeda(item.preco)} un.</small>
          </div>
          <div class="qty-controls">
            <button type="button" onclick="alterarQtd(${item.id}, -1)">-</button>
            <span>${item.qtd}</span>
            <button type="button" onclick="alterarQtd(${item.id}, 1)">+</button>
          </div>
        </div>
      `).join('');
    }

    const subtotal = carrinho.reduce((acc, i) => acc + (i.preco * i.qtd), 0);
    const tipoEntrega = document.getElementById('tipoEntrega').value;
    const taxa = tipoEntrega === 'Entrega' ? cfg.taxaEntrega : 0;
    const total = subtotal + taxa;

    document.getElementById('subtotalValor').textContent = formatarMoeda(subtotal);
    document.getElementById('entregaValor').textContent = formatarMoeda(taxa);
    document.getElementById('totalValor').textContent = formatarMoeda(total);
  }

  document.getElementById('tipoEntrega').addEventListener('change', (e) => {
    const campoEnd = document.getElementById('campoEndereco');
    campoEnd.style.display = e.target.value === 'Entrega' ? 'flex' : 'none';
    atualizarCarrinho();
  });

  document.getElementById('btnAbrirCarrinho').addEventListener('click', () => {
    document.getElementById('clienteView').classList.remove('hidden');
    document.getElementById('adminView').classList.add('hidden');
    document.getElementById('checkoutSection').scrollIntoView({ behavior: 'smooth' });
  });

  // Upload de Receita
  const receitaInput = document.getElementById('receitaInput');
  const previewBox = document.getElementById('receitaPreviewBox');
  const previewImg = document.getElementById('receitaPreviewImg');

  receitaInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    arquivoReceita = file;
    document.getElementById('receitaFileName').textContent = file.name;
    previewBox.classList.remove('hidden');

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        previewImg.src = ev.target.result;
        previewImg.style.display = 'block';
      };
      reader.readAsDataURL(file);
    } else {
      previewImg.style.display = 'none';
    }
  });

  document.getElementById('btnRemoverReceita').addEventListener('click', () => {
    arquivoReceita = null;
    receitaInput.value = '';
    previewBox.classList.add('hidden');
  });

  // Enviar Pedido
  document.getElementById('pedidoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (carrinho.length === 0 && !arquivoReceita) {
      alert('Adicione pelo menos um medicamento ao carrinho ou anexe uma receita médica.');
      return;
    }

    const exigeReceita = carrinho.some(i => i.receita);
    if (exigeReceita && !arquivoReceita) {
      alert('Um ou mais itens selecionados exigem receita médica. Por favor, anexe a receita acima.');
      document.getElementById('secaoReceita').scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const btn = document.getElementById('btnEnviarPedido');
    btn.disabled = true;
    btn.textContent = 'Enviando pedido...';

    const subtotal = carrinho.reduce((acc, i) => acc + (i.preco * i.qtd), 0);
    const tipoEntrega = document.getElementById('tipoEntrega').value;
    const taxa = tipoEntrega === 'Entrega' ? cfg.taxaEntrega : 0;
    const total = subtotal + taxa;

    const formData = new FormData();
    formData.append('cliente', document.getElementById('clienteNome').value);
    formData.append('telefone', document.getElementById('clienteTelefone').value);
    formData.append('entrega', tipoEntrega);
    formData.append('endereco', document.getElementById('clienteEndereco').value);
    formData.append('pagamento', document.getElementById('formaPagamento').value);
    formData.append('observacoes', document.getElementById('clienteObs').value);
    formData.append('itens', JSON.stringify(carrinho));
    formData.append('total', total.toFixed(2));
    if (arquivoReceita) {
      formData.append('receita', arquivoReceita);
    }

    try {
      const resp = await fetch('/api/pedidos', { method: 'POST', body: formData });
      const data = await resp.json();

      if (data.sucesso) {
        const p = data.pedido;
        const resumoItens = p.itens.length > 0
          ? p.itens.map(i => `• ${i.qtd}x ${i.nome}`).join('%0A')
          : '• Pedido via Receita Anexada';
        const linkReceita = p.receitaUrl ? `%0A*Receita:* ${window.location.origin}${p.receitaUrl}` : '';
        const msgWpp = `*Novo Pedido - ${cfg.nome}*%0A*Código:* ${p.id}%0A*Cliente:* ${p.cliente}%0A*Entrega:* ${p.entrega} (${p.endereco})%0A*Pagamento:* ${p.pagamento}%0A%0A*Itens:*%0A${resumoItens}${linkReceita}%0A%0A*Total Estimado:* ${formatarMoeda(p.total)}`;

        document.getElementById('btnWhatsAppConfirm').href = `https://wa.me/${cfg.whatsapp}?text=${msgWpp}`;
        document.getElementById('modalSucesso').classList.remove('hidden');

        carrinho = [];
        arquivoReceita = null;
        receitaInput.value = '';
        previewBox.classList.add('hidden');
        document.getElementById('pedidoForm').reset();
        atualizarCarrinho();
      } else {
        alert('Erro ao enviar pedido. Tente novamente.');
      }
    } catch (err) {
      alert('Falha de conexão com o servidor.');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Enviar Pedido e Receita para Farmácia';
    }
  });

  document.getElementById('btnFecharModal').addEventListener('click', () => {
    document.getElementById('modalSucesso').classList.add('hidden');
  });

  // Painel da Farmácia
  async function carregarPedidosAdmin() {
    const lista = document.getElementById('listaPedidosAdmin');
    lista.innerHTML = '<p>Carregando pedidos...</p>';
    try {
      const resp = await fetch('/api/pedidos');
      const pedidos = await resp.json();
      if (pedidos.length === 0) {
        lista.innerHTML = '<p>Nenhum pedido recebido ainda.</p>';
        return;
      }
      lista.innerHTML = pedidos.map(p => `
        <div class="order-card-admin">
          <div class="order-top-row">
            <strong>${p.id} — ${p.cliente} (${p.telefone})</strong>
            <span>${p.data} | Status: <strong>${p.status}</strong></span>
          </div>
          <p><strong>Recebimento:</strong> ${p.entrega} — ${p.endereco} | <strong>Pagamento:</strong> ${p.pagamento}</p>
          <p><strong>Itens:</strong> ${p.itens.length > 0 ? p.itens.map(i => `${i.qtd}x ${i.nome}`).join(', ') : 'Apenas receita anexada'}</p>
          ${p.observacoes ? `<p><strong>Obs:</strong> ${p.observacoes}</p>` : ''}
          <p><strong>Total:</strong> ${formatarMoeda(p.total)}</p>
          ${p.receitaUrl ? `<a href="${p.receitaUrl}" target="_blank" class="recipe-link-btn">Abrir Receita Anexada (${p.receitaNome})</a>` : '<small>Sem receita anexada</small>'}
        </div>
      `).join('');
    } catch (err) {
      lista.innerHTML = '<p>Erro ao carregar pedidos.</p>';
    }
  }

  document.getElementById('btnToggleAdmin').addEventListener('click', () => {
    document.getElementById('clienteView').classList.add('hidden');
    document.getElementById('adminView').classList.remove('hidden');
    carregarPedidosAdmin();
  });

  document.getElementById('btnVoltarLoja').addEventListener('click', () => {
    document.getElementById('adminView').classList.add('hidden');
    document.getElementById('clienteView').classList.remove('hidden');
  });

  document.getElementById('btnAtualizarPedidos').addEventListener('click', carregarPedidosAdmin);
  atualizarCarrinho();
});
