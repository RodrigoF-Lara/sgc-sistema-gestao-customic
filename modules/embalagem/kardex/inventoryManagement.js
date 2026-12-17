document.addEventListener("DOMContentLoaded", async () => {
  const codigoEl = document.getElementById("codigo");
  const btnConsultar = document.getElementById("consultarBtn");
  const produtoInfo = document.getElementById("produtoInfo");
  const infoCodigo = document.getElementById("infoCodigo");
  const infoDescricao = document.getElementById("infoDescricao");
  const infoQuantidade = document.getElementById("infoQuantidade");

  const entradaSaidaContainer = document.getElementById("entradaSaidaContainer");
  const statusEl = document.getElementById("status");
  
  // Novos elementos para modal
  const btnEntrada = document.getElementById("btnEntrada");
  const btnSaida = document.getElementById("btnSaida");
  const modalMovimento = document.getElementById("modalMovimento");
  const closeModal = document.getElementById("closeModal");
  const formMovimento = document.getElementById("formMovimento");
  const tituloModal = document.getElementById("tituloModal");
  const iconModal = document.getElementById("iconModal");
  const inputTipoMovimento = document.getElementById("inputTipoMovimento");
  const submitBtn = document.getElementById("submitBtn");

  const historicoContainer = document.getElementById("historicoContainer");
  const historicoBody = document.getElementById("historicoBody");
  
  // Novos elementos para estatísticas
  const estatisticasContainer = document.getElementById("estatisticasContainer");
  const saldoPorLocalContainer = document.getElementById("saldoPorLocalContainer");

  const btnZerarEndereco = document.getElementById("btnZerarEndereco");
  const modalZerarEndereco = document.getElementById("modalZerarEndereco");
  const btnZerarCodigo = document.getElementById("btnZerarCodigo");
  const modalZerarCodigo = document.getElementById("modalZerarCodigo");
  const btnAlterarEndereco = document.getElementById("btnAlterarEndereco");
  const modalAlterarEndereco = document.getElementById("modalAlterarEndereco");

  let codigoAtual = "";
  let loteSelecionado = null;

  // --- Permissões por botão (matriz: ações especiais) ---
  const BTN_PERMS = [
    { el: btnEntrada, linkId: "estoque-entrada" },
    { el: btnSaida, linkId: "estoque-saida" },
    { el: btnZerarEndereco, linkId: "estoque-zerar-endereco" },
    { el: btnZerarCodigo, linkId: "estoque-zerar-codigo" },
    { el: btnAlterarEndereco, linkId: "estoque-alterar-endereco" },
  ];

  function authHeaders(extra) {
    const h = Object.assign({ "Content-Type": "application/json" }, extra || {});
    if (window.SGCPermissoes) {
      const a = window.SGCPermissoes.authHeaders();
      Object.assign(h, a);
    } else {
      const nivel = localStorage.getItem("userLevel");
      const code = localStorage.getItem("userCode");
      if (nivel) h["x-user-level"] = nivel;
      if (code) h["x-user-code"] = code;
    }
    return h;
  }

  async function lerResposta(res) {
    const texto = await res.text();
    let data = {};
    if (texto) {
      try {
        data = JSON.parse(texto);
      } catch (_) {
        const aviso = /An error occurred|FUNCTION_INVOCATION_TIMEOUT|FUNCTION_INVOCATION_FAILED/i.test(texto)
          ? "O servidor interrompeu a operação antes de concluir. Tente de novo."
          : (texto.replace(/\s+/g, " ").trim().slice(0, 160) || `HTTP ${res.status}`);
        throw new Error(aviso);
      }
    }
    if (!res.ok) throw new Error((data && data.message) || `HTTP ${res.status}`);
    return data;
  }

  function podeAcao(linkId) {
    if (window.SGCPermissoes && typeof window.SGCPermissoes.podeAcessar === "function") {
      return window.SGCPermissoes.podeAcessar(linkId);
    }
    // Sem helper carregado: só ADM (legado)
    const n = String(localStorage.getItem("userLevel") || "").toLowerCase();
    return n === "adm" || n === "1" || n === "administrador" || n === "admin";
  }

  /** Aplica visibilidade dos botões conforme permissão (esconde se negado). */
  function aplicarPermissoesBotoes(habilitarAposConsulta) {
    let algumVisivel = false;
    BTN_PERMS.forEach(({ el, linkId }) => {
      if (!el) return;
      const permitido = podeAcao(linkId);
      if (!permitido) {
        el.style.display = "none";
        el.disabled = true;
        el.setAttribute("data-perm-hidden", "1");
        el.title = "Sem permissão para esta ação";
      } else {
        el.style.display = "";
        el.removeAttribute("data-perm-hidden");
        el.title = "";
        el.disabled = !habilitarAposConsulta;
        algumVisivel = true;
      }
    });
    // Se nenhum botão liberado, esconde o card inteiro de movimentações
    if (entradaSaidaContainer && habilitarAposConsulta && !algumVisivel) {
      const card = entradaSaidaContainer.querySelector(".botoes-movimento");
      if (card) {
        let msg = entradaSaidaContainer.querySelector(".perm-sem-acoes");
        if (!msg) {
          msg = document.createElement("p");
          msg.className = "perm-sem-acoes";
          msg.style.cssText = "text-align:center;color:#666;padding:12px;";
          msg.textContent = "Você não tem permissão para movimentar estoque. Apenas consulta.";
          entradaSaidaContainer.querySelector(".gerenciar-card")?.appendChild(msg);
        }
      }
    }
  }

  // Carrega permissões e protege a página de estoque
  if (window.SGCPermissoes) {
    try {
      await window.SGCPermissoes.carregar();
      if (!window.SGCPermissoes.podeAcessar("estoque")) {
        alert("Acesso negado. Você não tem permissão para Gerenciar Estoque.");
        window.location.href = "/menu.html";
        return;
      }
    } catch (e) {
      console.warn("Falha ao carregar permissões:", e);
    }
  }
  aplicarPermissoesBotoes(false);

  async function consultar(codigo) {
    codigoAtual = codigo;
    produtoInfo.style.display = "none";
    entradaSaidaContainer.style.display = "none";
    historicoContainer.style.display = "none";
    estatisticasContainer.style.display = "none";
    saldoPorLocalContainer.style.display = "none";
    
    statusEl.style.color = "#222";
    statusEl.textContent = "Buscando...";
    
    try {
      const res = await fetch(`/api/embalagem/inventory?codigo=${encodeURIComponent(codigo)}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Erro ao consultar" }));
        throw new Error(err.message || "Erro ao consultar");
      }
      const data = await res.json();
      
      infoCodigo.textContent = data.codigo || codigo;
      infoDescricao.textContent = data.descricao || "-";
      infoQuantidade.textContent = (data.saldo !== undefined) ? data.saldo : "-";
      
      produtoInfo.style.display = "block";
      entradaSaidaContainer.style.display = "block";
      historicoContainer.style.display = "block";
      
      renderHistorico(data.movimentos || []);
      renderEstatisticas(data);
      await buscarSaldoAgrupado(codigo);
      
      statusEl.textContent = "";
      
      // Habilita só os botões permitidos pelo cargo
      aplicarPermissoesBotoes(true);
      loteSelecionado = null; // Reseta lote selecionado

    } catch (err) {
      statusEl.style.color = "#c00";
      statusEl.textContent = `Erro: ${err.message}`;
      aplicarPermissoesBotoes(false);
    }
  }

  async function buscarSaldoAgrupado(codigo) {
    const saldoLocalBody = document.getElementById("saldoLocalBody");
    saldoPorLocalContainer.style.display = 'block';
    saldoLocalBody.innerHTML = '<tr><td colspan="5">Buscando...</td></tr>';
    
    try {
        const res = await fetch(`/api/embalagem/inventory?action=saldoLocal&codigo=${encodeURIComponent(codigo)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);
        renderSaldoAgrupado(data.locais);
    } catch (err) {
        saldoLocalBody.innerHTML = `<tr><td colspan="5" style="color:#c00;">${err.message}</td></tr>`;
    }
  }

  function renderSaldoAgrupado(locais) {
    const saldoLocalBody = document.getElementById("saldoLocalBody");
    saldoLocalBody.innerHTML = "";
    if (!locais || locais.length === 0) {
      saldoLocalBody.innerHTML = '<tr><td colspan="5" class="info-message">Nenhum saldo encontrado para este produto.</td></tr>';
      return;
    }
    
    locais.forEach(local => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${local.ARMAZEM || "-"}</td>
            <td>${local.ENDERECO || "-"}</td>
            <td>${local.TAM_LOTE || 0}</td>
            <td class="text-right">${local.QNT_CAIXAS || 0}</td>
            <td class="text-right"><strong>${local.SALDO || 0}</strong></td>
        `;
        saldoLocalBody.appendChild(tr);
    });
  }

  /** Normaliza OPERACAO: SAÍDA/SAIDA/saida etc. */
  function normalizarOperacao(op) {
    return String(op || '')
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function isEntrada(mov) {
    const op = normalizarOperacao(mov && mov.OPERACAO);
    if (op === 'ENTRADA') return true;
    if (op === 'SAIDA') return false;
    // fallback pelo sinal da quantidade
    return Number(mov && mov.QNT) > 0;
  }

  function isSaida(mov) {
    const op = normalizarOperacao(mov && mov.OPERACAO);
    if (op === 'SAIDA') return true;
    if (op === 'ENTRADA') return false;
    return Number(mov && mov.QNT) < 0;
  }

  function renderEstatisticas(data) {
    if (!estatisticasContainer) return;
    
    const movimentos = data.movimentos || [];
    // Preferir totais da API (kardex completo); fallback no histórico carregado
    const totalEntradas = data.totalEntradas != null
      ? Number(data.totalEntradas)
      : movimentos.filter(isEntrada).length;
    const totalSaidas = data.totalSaidas != null
      ? Number(data.totalSaidas)
      : movimentos.filter(isSaida).length;
    const ultimaDt = data.ultimaMovimentacao || movimentos[0]?.DT || null;
    const saldoTotal = data.saldo || 0;
    const estoqueMinimo = data.estoqueMinimo;
    const estoqueIdeal = data.estoqueIdeal;
    const estoqueMaximo = data.estoqueMaximo;
    const termometro = calcularTermometro(saldoTotal, estoqueMinimo, estoqueIdeal, estoqueMaximo);
    
    estatisticasContainer.innerHTML = `
      <h3>📊 Estatísticas Rápidas</h3>
      <div class="estatisticas-grid">
        <div class="stat-card destaque-saldo">
          <i class="fa-solid fa-boxes-stacked"></i>
          <span class="stat-label">Saldo Total em Estoque</span>
          <span class="stat-value" style="color: #030303; font-size: 32px;">${saldoTotal.toLocaleString('pt-BR')}</span>
        </div>
        <div class="stat-card">
          <i class="fa-solid fa-arrow-up"></i>
          <span class="stat-label">Total Entradas</span>
          <span class="stat-value">${totalEntradas.toLocaleString('pt-BR')}</span>
        </div>
        <div class="stat-card">
          <i class="fa-solid fa-arrow-down" style="color: #f44336;"></i>
          <span class="stat-label">Total Saídas</span>
          <span class="stat-value">${totalSaidas.toLocaleString('pt-BR')}</span>
        </div>
        <div class="stat-card">
          <i class="fa-solid fa-calendar-days"></i>
          <span class="stat-label">Última Movimentação</span>
          <span class="stat-value">${ultimaDt ? String(ultimaDt).split('-').reverse().join('/') : '-'}</span>
        </div>
      </div>
      <div style="margin-top: 18px; background: #fff; border: 1px solid #d0d5dd; border-radius: 12px; padding: 18px; box-shadow: 0 2px 10px rgba(16,24,40,0.04);">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; margin-bottom:12px;">
          <div>
            <h3 style="margin:0; color:#1f2937; font-size:20px;">🌡️ Termômetro de Estoque</h3>
            <p style="margin:6px 0 0; color:#667085; font-size:14px;">Comparativo entre saldo atual e faixas mínimo, ideal e máximo.</p>
          </div>
          <span style="display:inline-flex; align-items:center; padding:8px 14px; border-radius:999px; font-size:13px; font-weight:700; ${termometro.statusStyle}">${termometro.status}</span>
        </div>
        <div style="display:grid; grid-template-columns: minmax(260px, 1.3fr) repeat(4, minmax(120px, 1fr)); gap:12px; align-items:center;">
          <div>
            <div style="height:14px; background:#e5e7eb; border-radius:999px; overflow:hidden;">
              <div style="height:100%; width:${termometro.percentual.toFixed(1)}%; background:${termometro.corBarra}; border-radius:999px;"></div>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; margin-top:8px; font-size:12px; color:#667085; flex-wrap:wrap;">
              <span>Mín: ${numeroFormatado(estoqueMinimo)}</span>
              <span>Ideal: ${numeroFormatado(estoqueIdeal)}</span>
              <span>Máx: ${numeroFormatado(estoqueMaximo)}</span>
              <span>${termometro.percentual.toFixed(1)}% do máximo</span>
            </div>
          </div>
          <div style="background:#f8fafc; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#667085;">Saldo Atual</div>
            <div style="font-size:24px; font-weight:700; color:#111827; margin-top:4px;">${numeroFormatado(saldoTotal)}</div>
          </div>
          <div style="background:#f8fafc; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#667085;">Estoque Mínimo</div>
            <div style="font-size:22px; font-weight:700; color:#111827; margin-top:4px;">${numeroFormatado(estoqueMinimo)}</div>
          </div>
          <div style="background:#f8fafc; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#667085;">Estoque Ideal</div>
            <div style="font-size:22px; font-weight:700; color:#111827; margin-top:4px;">${numeroFormatado(estoqueIdeal)}</div>
          </div>
          <div style="background:#f8fafc; border-radius:10px; padding:12px;">
            <div style="font-size:12px; color:#667085;">Necessidade p/ Ideal</div>
            <div style="font-size:22px; font-weight:700; color:#111827; margin-top:4px;">${numeroFormatado(termometro.necessidadeIdeal)}</div>
          </div>
        </div>
      </div>
    `;
    
    estatisticasContainer.style.display = "block";
  }

  function calcularTermometro(saldo, estoqueMinimo, estoqueIdeal, estoqueMaximo) {
    const minimo = numeroOuNulo(estoqueMinimo);
    const ideal = numeroOuNulo(estoqueIdeal);
    const maximo = numeroOuNulo(estoqueMaximo);
    const saldoNumerico = Number(saldo || 0);

    if (minimo === null || ideal === null || maximo === null) {
      return {
        status: 'SEM PARAMETRO',
        percentual: 0,
        necessidadeIdeal: 0,
        corBarra: '#98a2b3',
        statusStyle: 'background:#f1f5f9; color:#475467;'
      };
    }

    let status = 'REGULAR';
    let corBarra = '#1d4ed8';
    let statusStyle = 'background:#e8f2ff; color:#1d4ed8;';

    if (saldoNumerico < minimo) {
      status = 'ABAIXO DO MINIMO';
      corBarra = '#ef4444';
      statusStyle = 'background:#ffe3e3; color:#b42318;';
    } else if (saldoNumerico === minimo) {
      status = 'NO MINIMO';
      corBarra = '#f59e0b';
      statusStyle = 'background:#fff4cc; color:#9a6700;';
    } else if (saldoNumerico > maximo) {
      status = 'EXCEDENTE';
      corBarra = '#12b76a';
      statusStyle = 'background:#e8f8ef; color:#067647;';
    }

    return {
      status,
      percentual: maximo > 0 ? Math.min((saldoNumerico / maximo) * 100, 100) : 0,
      necessidadeIdeal: saldoNumerico < ideal ? ideal - saldoNumerico : 0,
      corBarra,
      statusStyle
    };
  }

  function numeroOuNulo(valor) {
    return valor === null || valor === undefined ? null : Number(valor);
  }

  function numeroFormatado(valor) {
    if (valor === null || valor === undefined || Number.isNaN(Number(valor))) {
      return '-';
    }

    return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 });
  }

  function renderHistorico(rows) {
    historicoBody.innerHTML = "";
    if (!rows || rows.length === 0) {
      historicoBody.innerHTML =
        '<tr><td colspan="9" style="text-align:center;">Nenhum histórico encontrado</td></tr>';
      return;
    }

    rows.forEach((row) => {
      const entrada = isEntrada(row);
      const saida = isSaida(row);
      const motivo = String(row.MOTIVO || "").trim().toUpperCase();
      const ehRetorno = motivo === "RETORNO";
      const ehEstorno = motivo.startsWith("ESTORNO");
      const ehRequisicao = motivo === "REQUISICAO";
      const saldoBruto = Number(row.SALDO_APOS);
      const saldoApos = Number.isFinite(saldoBruto) ? Math.round(saldoBruto * 1000) / 1000 : NaN;
      const saldoAposOk = row.ID_TB_RESUMO && Number.isFinite(saldoApos) && saldoApos >= 0;
      const opLabel = entrada ? "ENTRADA" : (saida ? "SAÍDA" : (row.OPERACAO || "-"));
      const marcaRetorno = ehRetorno
        ? '<div style="font-size:11px;font-weight:700;color:#e65100;">retorno</div>'
        : (ehEstorno
          ? '<div style="font-size:11px;font-weight:700;color:#1565c0;">estorno</div>'
          : (ehRequisicao
            ? '<div style="font-size:11px;font-weight:700;color:#e65100;">requisição</div>'
            : ""));
      const restam = saida && saldoAposOk
        ? `<div style="font-size:11px;color:#555;font-weight:600;">restam ${numeroFormatado(saldoApos)}</div>`
        : "";
      const reimprimir = entrada && !ehEstorno
        ? `<button class="btn-reimprimir" title="Reimprimir Etiqueta"><i class="fa-solid fa-print"></i></button>`
        : (ehRetorno && saldoAposOk && saldoApos > 0
          ? `<button class="btn-reimprimir" title="Reimprimir a etiqueta de retorno, com a quantidade que restou"><i class="fa-solid fa-print"></i></button>`
          : "");
      historicoBody.innerHTML += `
        <tr data-id-movimento="${row.ID_TB_RESUMO || ""}" data-retorno="${ehRetorno ? "1" : "0"}" data-restante="${saldoAposOk ? saldoApos : ""}" data-ano="${row.KARDEX || ""}">
          <td>${row.ID_TB_RESUMO || "-"}</td>
          <td><span class="badge ${
            entrada ? "badge-entrada" : "badge-saida"
          }">${entrada ? "📥" : "📤"} ${opLabel}</span>${marcaRetorno}</td>
          <td>${row.ENDERECO || "-"}</td>
          <td>${row.ARMAZEM ? String(row.ARMAZEM).padStart(2, "0") : "-"}</td>
          <td class="text-right"><strong style="color:${Number(row.QNT) < 0 ? '#c62828' : 'inherit'}">${row.QNT ?? 0}</strong>${restam}</td>
          <td>${row.USUARIO || "-"}</td>
          <td>${row.DT ? row.DT.split('-').reverse().join('/') : '-'}</td>
          <td>${row.HR || "-"}</td>
          <td class="actions-cell">${reimprimir}</td>
        </tr>
      `;
    });
  }

  // --- Lógica de Zerar Código ---

  btnZerarCodigo.addEventListener("click", () => {
    if (!codigoAtual) return;
    const descricao = document.getElementById("infoDescricao").textContent.trim();
    const saldo = document.getElementById("infoQuantidade").textContent.trim();
    document.getElementById("msgZerarCodigo").textContent =
      `Você está prestes a zerar TODAS as ${saldo} unidades do produto ${descricao} (${codigoAtual}) em todos os endereços.`;
    modalZerarCodigo.style.display = "flex";
  });

  document.getElementById("closeModalZerarCodigo").addEventListener("click", () => {
    modalZerarCodigo.style.display = "none";
  });

  document.getElementById("cancelarZerarCodigo").addEventListener("click", () => {
    modalZerarCodigo.style.display = "none";
  });

  window.addEventListener("click", (e) => {
    if (e.target === modalZerarCodigo) modalZerarCodigo.style.display = "none";
  });

  document.getElementById("confirmarZerarCodigo").addEventListener("click", async () => {
    const btn = document.getElementById("confirmarZerarCodigo");
    btn.disabled = true;
    btn.textContent = "Zerando...";
    const usuario = localStorage.getItem("userName") || "WEB";

    try {
      const res = await fetch("/api/embalagem/inventory", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          codigo: codigoAtual,
          tipo: "ZERAR_CODIGO",
          quantidade: 0,
          usuario,
        }),
      });
      const data = await lerResposta(res);

      modalZerarCodigo.style.display = "none";
      statusEl.style.color = "#28a745";
      statusEl.textContent = data.message || "Código zerado com sucesso!";
      setTimeout(() => consultar(codigoAtual), 500);
    } catch (err) {
      alert(`Erro ao zerar código: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = "🗑️ SIM, ZERAR TUDO";
    }
  });

  // --- Lógica de Alterar Endereço ---

  btnAlterarEndereco.addEventListener("click", () => {
    if (!codigoAtual) return;
    document.getElementById("armAtualAlterar").value = "";
    document.getElementById("endAtualAlterar").value = "";
    document.getElementById("armNovoAlterar").value = "";
    document.getElementById("endNovoAlterar").value = "";
    document.getElementById("confirmarAlterarContainer").style.display = "none";
    const btn = document.getElementById("submitAlterar");
    btn.textContent = "🔍 Localizar Saldo";
    btn.dataset.step = "localizar";
    btn.disabled = false;
    modalAlterarEndereco.style.display = "flex";
  });

  document.getElementById("closeModalAlterar").addEventListener("click", () => {
    modalAlterarEndereco.style.display = "none";
  });

  document.getElementById("cancelarAlterar").addEventListener("click", () => {
    modalAlterarEndereco.style.display = "none";
  });

  window.addEventListener("click", (e) => {
    if (e.target === modalAlterarEndereco) modalAlterarEndereco.style.display = "none";
  });

  document.getElementById("formAlterarEndereco").addEventListener("submit", async (e) => {
    e.preventDefault();
    const armAtual = document.getElementById("armAtualAlterar").value.trim();
    const endAtual = document.getElementById("endAtualAlterar").value.trim();
    const armNovo = document.getElementById("armNovoAlterar").value.trim();
    const endNovo = document.getElementById("endNovoAlterar").value.trim();
    const usuario = localStorage.getItem("userName") || "WEB";
    const btn = document.getElementById("submitAlterar");
    const step = btn.dataset.step || "localizar";

    if (step === "localizar") {
      btn.disabled = true;
      btn.textContent = "Buscando...";
      try {
        const res = await fetch(`/api/embalagem/inventory?action=saldoPorLote&codigo=${encodeURIComponent(codigoAtual)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        const lotesFiltrados = (data.lotes || []).filter(l =>
          String(l.ARMAZEM).trim() === armAtual && String(l.ENDERECO).trim() === endAtual
        );

        if (lotesFiltrados.length === 0) {
          alert(`Nenhum saldo encontrado para o produto ${codigoAtual} no armazém ${armAtual} / endereço ${endAtual}.`);
          btn.disabled = false;
          btn.textContent = "🔍 Localizar Saldo";
          return;
        }

        const totalSaldo = lotesFiltrados.reduce((sum, l) => sum + (l.SALDO || 0), 0);
        const descricao = document.getElementById("infoDescricao").textContent.trim();
        document.getElementById("mensagemConfirmarAlterar").textContent =
          `Transferir ${totalSaldo} unidades de "${descricao}" (${codigoAtual}) ` +
          `de ARM:${armAtual} END:${endAtual} → ARM:${armNovo} END:${endNovo}?`;
        document.getElementById("confirmarAlterarContainer").style.display = "block";
        btn.textContent = "✅ CONFIRMAR TRANSFERÊNCIA";
        btn.dataset.step = "confirmar";
        btn.disabled = false;
      } catch (err) {
        alert(`Erro: ${err.message}`);
        btn.disabled = false;
        btn.textContent = "🔍 Localizar Saldo";
      }
    } else {
      btn.disabled = true;
      btn.textContent = "Transferindo...";
      try {
        const res = await fetch("/api/embalagem/inventory", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            codigo: codigoAtual,
            tipo: "ALTERAR_ENDERECO",
            quantidade: 0,
            usuario,
            armazem: armAtual,
            endereco: endAtual,
            novoArmazem: armNovo,
            novoEndereco: endNovo,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        btn.disabled = false;
        modalAlterarEndereco.style.display = "none";
        statusEl.style.color = "#28a745";
        statusEl.textContent = data.message || "Endereço alterado com sucesso!";
        setTimeout(() => consultar(codigoAtual), 500);
      } catch (err) {
        alert(`Erro ao alterar endereço: ${err.message}`);
        btn.disabled = false;
        btn.textContent = "✅ CONFIRMAR TRANSFERÊNCIA";
      }
    }
  });

  // --- Lógica de Zerar Endereço ---

  btnZerarEndereco.addEventListener("click", () => {
    if (!codigoAtual) return;
    document.getElementById("armazemZerar").value = "";
    document.getElementById("enderecoZerar").value = "";
    document.getElementById("confirmarZerarContainer").style.display = "none";
    const submitBtn = document.getElementById("submitZerarEndereco");
    submitBtn.textContent = "🔍 Localizar Saldo";
    submitBtn.dataset.step = "localizar";
    submitBtn.disabled = false;
    modalZerarEndereco.style.display = "flex";
  });

  document.getElementById("closeModalZerar").addEventListener("click", () => {
    modalZerarEndereco.style.display = "none";
  });

  document.getElementById("cancelarZerar").addEventListener("click", () => {
    modalZerarEndereco.style.display = "none";
  });

  window.addEventListener("click", (e) => {
    if (e.target === modalZerarEndereco) {
      modalZerarEndereco.style.display = "none";
    }
  });

  document.getElementById("formZerarEndereco").addEventListener("submit", async (e) => {
    e.preventDefault();
    const arm = document.getElementById("armazemZerar").value.trim();
    const end = document.getElementById("enderecoZerar").value.trim();
    const usuario = localStorage.getItem("userName") || "WEB";
    const submitBtn = document.getElementById("submitZerarEndereco");
    const step = submitBtn.dataset.step || "localizar";

    if (step === "localizar") {
      // Passo 1: buscar o saldo do endereço e confirmar
      submitBtn.disabled = true;
      submitBtn.textContent = "Buscando...";
      try {
        const res = await fetch(`/api/embalagem/inventory?action=saldoPorLote&codigo=${encodeURIComponent(codigoAtual)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        const lotesFiltrados = (data.lotes || []).filter(l =>
          String(l.ARMAZEM).trim() === arm && String(l.ENDERECO).trim() === end
        );

        if (lotesFiltrados.length === 0) {
          alert(`Nenhum saldo encontrado para o produto ${codigoAtual} no armazém ${arm} / endereço ${end}.`);
          submitBtn.disabled = false;
          submitBtn.textContent = "🔍 Localizar Saldo";
          return;
        }

        const totalSaldo = lotesFiltrados.reduce((sum, l) => sum + (l.SALDO || 0), 0);
        const descricao = document.getElementById("infoDescricao").textContent.trim();
        document.getElementById("mensagemConfirmarZerar").textContent =
          `Confirmar SAÍDA de ${totalSaldo} unidades do produto ${descricao} (${codigoAtual}) ` +
          `no armazém ${arm} / endereço ${end}?`;
        document.getElementById("confirmarZerarContainer").style.display = "block";
        submitBtn.textContent = "⚠️ CONFIRMAR ZERAMENTO";
        submitBtn.dataset.step = "confirmar";
        submitBtn.disabled = false;
      } catch (err) {
        alert(`Erro: ${err.message}`);
        submitBtn.disabled = false;
        submitBtn.textContent = "🔍 Localizar Saldo";
      }
    } else {
      // Passo 2: executar o zeramento
      submitBtn.disabled = true;
      submitBtn.textContent = "Zerando...";
      try {
        const res = await fetch("/api/embalagem/inventory", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            codigo: codigoAtual,
            tipo: "ZERAR_ENDERECO",
            quantidade: 0,
            usuario,
            armazem: arm,
            endereco: end,
          }),
        });
        const data = await lerResposta(res);

        submitBtn.disabled = false;
        modalZerarEndereco.style.display = "none";
        statusEl.style.color = "#28a745";
        statusEl.textContent = data.message || "Endereço zerado com sucesso!";
        setTimeout(() => consultar(codigoAtual), 500);
      } catch (err) {
        alert(`Erro ao zerar endereço: ${err.message}`);
        submitBtn.disabled = false;
        submitBtn.textContent = "⚠️ CONFIRMAR ZERAMENTO";
      }
    }
  });

  // --- Lógica de Eventos ---

  btnConsultar.addEventListener("click", () => {
    const codigo = codigoEl.value.trim();
    if (codigo) consultar(codigo);
  });

  codigoEl.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      const codigo = codigoEl.value.trim();
      if (codigo) consultar(codigo);
    }
  });

  const codigoUrl = (new URLSearchParams(window.location.search).get("codigo") || "").trim();
  if (codigoUrl) {
    codigoEl.value = codigoUrl;
    consultar(codigoUrl);
  }

  btnEntrada.addEventListener("click", () => {
    if (!codigoAtual) return;
    tituloModal.textContent = "📥 Registrar ENTRADA";
    tituloModal.style.color = "#4caf50";
    iconModal.textContent = "📥";
    iconModal.style.color = "#4caf50";
    inputTipoMovimento.value = "ENTRADA";
    submitBtn.className = "btn-movimento entrada";
    submitBtn.textContent = "✅ Registrar Entrada";

    // Mostra/oculta campos e ajusta validação
    document.getElementById('loteSelectorContainer').style.display = 'none';
    document.getElementById('loteIdModal').required = false; // <-- Correção
    document.getElementById('entradaFields').style.display = 'block';
    document.getElementById('repeticoesContainer').style.display = 'block';
    document.getElementById('retornoResumo').style.display = 'none';
    document.getElementById('btnEtiquetaRetorno').style.display = 'none';
    
    modalMovimento.style.display = "flex";
  });

  btnSaida.addEventListener("click", async () => {
    if (!codigoAtual) {
      alert('Consulte um produto antes de registrar uma saída.');
      return;
    }
    tituloModal.textContent = `📤 Registrar SAÍDA`;
    tituloModal.style.color = "#f44336";
    iconModal.textContent = "📤";
    iconModal.style.color = "#f44336";
    inputTipoMovimento.value = "SAIDA";
    submitBtn.className = "btn-movimento saida";
    submitBtn.textContent = "✅ Registrar Saída";

    // Mostra/oculta campos e ajusta validação
    document.getElementById('loteSelectorContainer').style.display = 'block';
    document.getElementById('loteIdModal').required = true; // <-- Correção
    document.getElementById('entradaFields').style.display = 'none';
    document.getElementById('repeticoesContainer').style.display = 'none';
    document.getElementById('retornoResumo').style.display = 'block';
    document.getElementById('btnEtiquetaRetorno').style.display = '';
    
    modalMovimento.style.display = "flex";

    // Busca e popula os lotes disponíveis
    const loteSelect = document.getElementById('loteIdModal');
    loteSelect.innerHTML = '<option value="">Carregando lotes...</option>';
    loteSelect.disabled = true;
    loteSelecionado = null; // Reseta seleção anterior
    atualizarResumoRetorno();

    try {
        const res = await fetch(`/api/embalagem/inventory?action=saldoPorLote&codigo=${encodeURIComponent(codigoAtual)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);

        if (data.lotes && data.lotes.length > 0) {
            loteSelect.innerHTML = '<option value="">Selecione um lote...</option>';
            data.lotes.forEach(lote => {
                const option = document.createElement('option');
                option.value = lote.ID;
                option.textContent = `ID: ${lote.ID} | End: ${lote.ENDERECO || 'N/A'} | Saldo: ${lote.SALDO}`;
                option.dataset.saldo = lote.SALDO;
                loteSelect.appendChild(option);
            });
            loteSelect.disabled = false;
        } else {
            loteSelect.innerHTML = '<option value="">Nenhum lote com saldo encontrado.</option>';
        }
    } catch (err) {
        loteSelect.innerHTML = `<option value="">Erro ao carregar lotes.</option>`;
        console.error(err);
    }
  });

  closeModal.addEventListener("click", () => {
    modalMovimento.style.display = "none";
  });
  
  window.addEventListener("click", (e) => {
    if (e.target === modalMovimento) {
      modalMovimento.style.display = "none";
    }
  });
  
  formMovimento.addEventListener("submit", (e) => {
    e.preventDefault();
    handleMovimento(false);
  });

  document.getElementById("btnEtiquetaRetorno").addEventListener("click", () => {
    handleMovimento(true);
  });

  document.getElementById("tamanhoLoteModal").addEventListener("input", atualizarResumoRetorno);

  function atualizarResumoRetorno() {
    const box = document.getElementById("retornoResumo");
    const texto = document.getElementById("retornoResumoTexto");
    const btn = document.getElementById("btnEtiquetaRetorno");
    if (!box || !texto || !btn) return;
    if (inputTipoMovimento.value !== "SAIDA") {
      box.style.display = "none";
      btn.style.display = "none";
      return;
    }
    box.style.display = "block";
    btn.style.display = "";
    const qtd = Number(document.getElementById("tamanhoLoteModal").value) || 0;
    if (!loteSelecionado || qtd <= 0) {
      texto.textContent = "Escolha o lote e informe quanto sai. O que ficar continua na mesma ID.";
      btn.disabled = true;
      btn.style.opacity = "0.5";
      return;
    }
    const ficam = Math.round((loteSelecionado.saldo - qtd) * 1000) / 1000;
    if (ficam <= 0) {
      texto.textContent = `Saem ${qtd}. A caixa zera. Use Registrar Saída.`;
      btn.disabled = true;
      btn.style.opacity = "0.5";
      return;
    }
    texto.textContent = `Saem ${qtd}. Ficam ${ficam} na mesma ID ${loteSelecionado.id}. A etiqueta mostra ${ficam}.`;
    btn.disabled = false;
    btn.style.opacity = "1";
  }

  document.getElementById('loteIdModal').addEventListener('change', function() {
    const selectedOption = this.options[this.selectedIndex];
    if (selectedOption && selectedOption.value) {
        loteSelecionado = {
            id: selectedOption.value,
            saldo: parseFloat(selectedOption.dataset.saldo)
        };
        // Atualiza o título do modal com o ID selecionado
        tituloModal.textContent = `📤 Registrar SAÍDA (Lote ID: ${loteSelecionado.id})`;
    } else {
        loteSelecionado = null;
        tituloModal.textContent = `📤 Registrar SAÍDA`;
    }
    atualizarResumoRetorno();
  });

  // ===== Filtros do Histórico de Movimentos =====
  function aplicarFiltrosHistorico() {
    const filtros = Array.from(document.querySelectorAll('.filtro-hist')).map(el => ({
      col: parseInt(el.dataset.col, 10),
      val: (el.value || '').trim().toLowerCase()
    })).filter(f => f.val !== '');

    const rows = historicoBody.querySelectorAll('tr');
    rows.forEach(tr => {
      // Não filtra linhas de mensagem (sem data-id-movimento)
      if (!tr.hasAttribute('data-id-movimento')) return;
      let visivel = true;
      for (const f of filtros) {
        const cell = tr.cells[f.col];
        if (!cell) { visivel = false; break; }
        const texto = cell.textContent.toLowerCase();
        if (!texto.includes(f.val)) { visivel = false; break; }
      }
      tr.style.display = visivel ? '' : 'none';
    });
  }

  document.querySelectorAll('.filtro-hist').forEach(el => {
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, aplicarFiltrosHistorico);
  });

  const btnLimparFiltrosHist = document.getElementById('btnLimparFiltrosHist');
  if (btnLimparFiltrosHist) {
    btnLimparFiltrosHist.addEventListener('click', () => {
      document.querySelectorAll('.filtro-hist').forEach(el => { el.value = ''; });
      aplicarFiltrosHistorico();
    });
  }

  // Reaplica filtros sempre que o histórico for renderizado novamente
  const _origRenderHistorico = renderHistorico;
  renderHistorico = function(rows) {
    _origRenderHistorico(rows);
    aplicarFiltrosHistorico();
  };

  // Listener para o botão de reimprimir etiqueta
  document.getElementById('historicoBody').addEventListener('click', function(event) {
    const target = event.target.closest('.btn-reimprimir');
    if (target) {
        const row = target.closest('tr');
        const operacao = row.cells[1].textContent.replace(/[^A-Za-zÀ-ɏ ]/g, '').trim();
        
        if (row.dataset.retorno === '1') {
            const dadosRetorno = {
                idMovimento: row.cells[0].textContent.trim(),
                codigo: codigoAtual,
                descricao: document.getElementById('infoDescricao').textContent.trim(),
                quantidade: row.dataset.restante,
                endereco: row.cells[2].textContent.trim(),
                armazem: row.cells[3].textContent.trim(),
                usuario: row.cells[5].textContent.trim(),
                dataHora: `${row.cells[6].textContent.trim()} ${row.cells[7].textContent.trim()}`,
                tipoMovimento: 'RETORNO',
                retorno: true,
                ano: row.dataset.ano || ''
            };
            window.selecionarEImprimirEtiqueta(dadosRetorno);
            return;
        }

        if (operacao !== 'ENTRADA') {
            alert('A reimpressão de etiquetas está disponível apenas para movimentações de ENTRADA.');
            return;
        }

        const dados = {
            idMovimento: row.cells[0].textContent.trim(),
            codigo: codigoAtual,
            descricao: document.getElementById('infoDescricao').textContent.trim(),
            quantidade: row.cells[4].textContent.trim(),
            endereco: row.cells[2].textContent.trim(),
            armazem: row.cells[3].textContent.trim(),
            usuario: row.cells[5].textContent.trim(),
            dataHora: `${row.cells[6].textContent.trim()} ${row.cells[7].textContent.trim()}`,
            tipoMovimento: operacao
        };
        window.selecionarEImprimirEtiqueta(dados);
    }
  });

  async function handleMovimento(etiquetaRetorno) {
    const tipo = inputTipoMovimento.value;
    const quantidade = Number(document.getElementById("tamanhoLoteModal").value) || 0;
    const repeticoes = (tipo === 'ENTRADA') ? (Number(document.getElementById("repeticoesModal").value) || 1) : 1;
    const observacao = document.getElementById("observacaoModal").value.trim();
    const endereco = (document.getElementById("enderecoModal").value || "").trim();
    const armazem = (document.getElementById("armazemModal").value || "").trim();
    const usuario = localStorage.getItem("userName") || "WEB";

    if (!codigoAtual || quantidade <= 0) {
      alert("A quantidade deve ser maior que zero.");
      return;
    }

    if (tipo === 'SAIDA') {
      if (!loteSelecionado) {
        alert("Erro fatal: Nenhum lote selecionado. A operação não pode continuar.");
        return;
      }
      if (quantidade > loteSelecionado.saldo) {
        alert(`Quantidade inválida. O lote selecionado (${loteSelecionado.id}) possui saldo de apenas ${loteSelecionado.saldo}.`);
        return;
      }
      if (etiquetaRetorno && quantidade >= loteSelecionado.saldo) {
        alert("Etiqueta de retorno é só para retirada parcial. Para zerar a caixa, use Registrar Saída.");
        return;
      }
    }

    if (etiquetaRetorno && tipo !== "SAIDA") return;

    statusEl.style.color = "#222";
    statusEl.textContent = "Registrando...";

    // Bloqueia o botão para evitar cliques duplicados
    const btnRetorno = document.getElementById("btnEtiquetaRetorno");
    submitBtn.disabled = true;
    if (btnRetorno) btnRetorno.disabled = true;
    const textoOriginalBtn = submitBtn.textContent;
    submitBtn.textContent = "⏳ Aguarde...";

    const etiquetasParaImprimir = [];
    let mensagemFinal = "";

    try {
      for (let i = 0; i < repeticoes; i++) {
        if (repeticoes > 1) {
          submitBtn.textContent = `? Registrando ${i + 1}/${repeticoes}...`;
          statusEl.textContent = `Registrando ${i + 1} de ${repeticoes}...`;
        }
        
        const body = {
          codigo: codigoAtual,
          tipo,
          quantidade: quantidade,
          usuario,
          endereco,
          armazem,
          observacao,
        };
        
        if (tipo === 'SAIDA') {
            body.idTbResumo = loteSelecionado.id;
            if (etiquetaRetorno) body.etiquetaRetorno = true;
        }

        const res = await fetch("/api/embalagem/inventory", {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify(body),
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.message || `Erro ao registrar movimento ${i + 1}`);
        }
        
        if (data.labelData && (tipo === 'ENTRADA' || data.labelData.retorno)) {
            data.labelData.dataHora = new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
            etiquetasParaImprimir.push(data.labelData);
        }
        if (etiquetaRetorno && data.message) mensagemFinal = data.message;
      }

      if (etiquetasParaImprimir.length > 0) {
        window.selecionarEImprimirEtiqueta(etiquetasParaImprimir);
      }
      
      modalMovimento.style.display = "none";
      formMovimento.reset();
      submitBtn.disabled = false;
      submitBtn.textContent = textoOriginalBtn;
      if (btnRetorno) {
        btnRetorno.disabled = false;
        btnRetorno.style.opacity = "1";
      }
      
      // Atraso para dar tempo ao DB de atualizar antes de reconsultar
      setTimeout(() => {
          consultar(codigoAtual);
      }, 500);
      
      statusEl.style.color = "#28a745";
      statusEl.textContent = mensagemFinal || `${repeticoes} movimento(s) registrado(s) com sucesso!`;

    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.textContent = textoOriginalBtn;
      if (btnRetorno) btnRetorno.disabled = false;
      atualizarResumoRetorno();
      statusEl.style.color = "#c00";
      statusEl.textContent = `Erro: ${err.message}`;
      modalMovimento.style.display = "none"; // Garante que o modal feche em caso de erro.
      // Re-consulta mesmo em caso de erro para atualizar a lista com os que deram certo
      setTimeout(() => {
        consultar(codigoAtual);
      }, 500);
    }
  }
});