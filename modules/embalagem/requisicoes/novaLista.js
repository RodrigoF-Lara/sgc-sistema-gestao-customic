(function () {
    const LIMITE = 150;
    let estoque = [];
    const pedido = new Map();

    function semAcento(valor) {
        return String(valor || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    function escapar(valor) {
        return String(valor ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
    }

    function numero(valor) {
        const n = Number(String(valor ?? "").trim().replace(",", "."));
        return Number.isFinite(n) ? n : NaN;
    }

    function fmt(valor) {
        return Number(valor || 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
    }

    function chave(codigo) {
        return String(codigo || "").trim().toUpperCase();
    }

    function authHeaders() {
        if (window.SGCPermissoes && window.SGCPermissoes.authHeaders) {
            return window.SGCPermissoes.authHeaders();
        }
        const headers = {};
        const nivel = localStorage.getItem("userLevel");
        const code = localStorage.getItem("userCode");
        if (nivel) headers["x-user-level"] = nivel;
        if (code) headers["x-user-code"] = code;
        return headers;
    }

    const status = document.getElementById("listaStatus");

    function avisar(texto, tipo) {
        if (!status) return;
        status.hidden = !texto;
        status.className = "req-aviso " + (tipo || "info");
        status.textContent = texto || "";
    }

    const filtrosColuna = { codigo: "", descricao: "", tipo: "", curva: "", saldo: "" };
    const rascunhoQtd = new Map();

    function contem(valor, filtro) {
        if (!filtro) return true;
        return semAcento(valor).includes(semAcento(filtro));
    }

    function filtrados() {
        const texto = semAcento(document.getElementById("filtroTextoReq").value);
        return estoque.filter((item) => {
            if (texto && !(semAcento(item.CODIGO).includes(texto) || semAcento(item.DESCRICAO).includes(texto))) return false;
            if (!contem(item.CODIGO, filtrosColuna.codigo)) return false;
            if (!contem(item.DESCRICAO, filtrosColuna.descricao)) return false;
            if (!contem(item.TIPO, filtrosColuna.tipo)) return false;
            if (!contem(item.CURVA_A_B_C, filtrosColuna.curva)) return false;
            if (filtrosColuna.saldo && !contem(fmt(item.SALDO), filtrosColuna.saldo) && !contem(item.SALDO, filtrosColuna.saldo)) return false;
            return true;
        });
    }

    function caixaColuna(coluna, rotulo) {
        return `<th><span class="req-col-titulo">${rotulo}</span><input class="req-filtro-col" type="search" data-filtro-coluna="${coluna}" value="${escapar(filtrosColuna[coluna])}" placeholder="Filtrar" autocomplete="off" /></th>`;
    }

    function renderDisponivel() {
        const box = document.getElementById("listaDisponivel");
        document.querySelectorAll("[data-qtd]").forEach((input) => {
            rascunhoQtd.set(chave(input.dataset.qtd), input.value);
        });
        const ativo = document.activeElement;
        const colunaAtiva = ativo && ativo.dataset ? ativo.dataset.filtroColuna : "";
        const cursor = colunaAtiva ? ativo.selectionStart : 0;
        if (!estoque.length) {
            box.innerHTML = '<p class="req-vazio">Clique em Gerar lista para carregar os produtos com saldo.</p>';
            return;
        }
        const linhas = filtrados();
        const visiveis = linhas.slice(0, LIMITE);
        const aviso = !linhas.length
            ? '<p class="req-vazio">Nenhum produto com esse filtro.</p>'
            : linhas.length > LIMITE
                ? `<p class="req-vazio">Mostrando ${LIMITE} de ${linhas.length}. Use as caixas do cabeçalho para reduzir a lista.</p>`
                : `<p class="req-vazio">${linhas.length} produto(s).</p>`;
        const corpo = visiveis.length
            ? visiveis.map((item, indice) => {
                const ja = pedido.get(chave(item.CODIGO));
                const curva = item.CURVA_A_B_C || "C";
                const curvaClass = curva === "A" ? "curva-a" : curva === "B" ? "curva-b" : "curva-c";
                const teto = tetoItem(item);
                const picking = Number(item.SALDO_PICKING) || 0;
                return `<tr class="${ja ? "req-ja" : ""}">
                    <td>${indice + 1}</td>
                    <td><strong>${escapar(item.CODIGO)}</strong></td>
                    <td>${escapar(item.DESCRICAO || "SEM DESCRIÇÃO")}</td>
                    <td><span class="badge" style="background:#6c757d">${escapar(item.TIPO || "N/A")}</span></td>
                    <td><span class="badge ${curvaClass}">${escapar(curva)}</span></td>
                    <td><strong>${fmt(item.SALDO)}</strong></td>
                    <td title="Endereço que começa com P"><strong style="${baixaMarcada() ? "color:#e65100" : ""}">${fmt(picking)}</strong></td>
                    <td><input class="req-qtd" type="number" min="0" max="${teto}" step="any" value="${ja ? ja.quantidade : escapar(rascunhoQtd.get(chave(item.CODIGO)) || "")}" data-qtd="${escapar(item.CODIGO)}" /></td>
                    <td><button type="button" class="btn-incluir" data-incluir="${escapar(item.CODIGO)}">${ja ? "Atualizar" : "Incluir"}</button></td>
                </tr>`;
            }).join("")
            : '<tr><td colspan="9" class="req-vazio">Nenhum produto com esse filtro.</td></tr>';
        box.innerHTML = aviso + `<div class="req-scroll"><table>
            <thead><tr>
                <th>#</th>
                ${caixaColuna("codigo", "Código")}
                ${caixaColuna("descricao", "Descrição")}
                ${caixaColuna("tipo", "Tipo")}
                ${caixaColuna("curva", "Curva")}
                ${caixaColuna("saldo", "Saldo")}
                <th title="Endereço que começa com P">Picking</th>
                <th>Quantidade</th><th></th>
            </tr></thead><tbody>
            ${corpo}
            </tbody></table></div>`;
        if (colunaAtiva) {
            const novo = box.querySelector('[data-filtro-coluna="' + colunaAtiva + '"]');
            if (novo) {
                novo.focus();
                const pos = Math.min(cursor || 0, novo.value.length);
                novo.setSelectionRange(pos, pos);
            }
        }
    }

    function renderPedido() {
        const box = document.getElementById("listaPedido");
        const titulo = document.getElementById("tituloPedido");
        const itens = [...pedido.values()];
        if (titulo) {
            titulo.innerHTML = '<i class="fa-solid fa-clipboard-check"></i> Itens da requisição (' + itens.length + ")";
        }
        if (!itens.length) {
            box.innerHTML = '<p class="req-vazio">Nenhum item incluído ainda.</p>';
            return;
        }
        const noPicking = baixaMarcada();
        box.innerHTML = `<div class="req-scroll"><table>
            <thead><tr><th>Código</th><th>Descrição</th><th>${noPicking ? "No picking" : "Disponível"}</th><th>Quantidade</th><th></th></tr></thead>
            <tbody>
            ${itens.map((item) => {
                const limite = noPicking ? (Number(item.saldoPicking) || 0) : item.saldo;
                return `<tr>
                <td><strong>${escapar(item.codigo)}</strong></td>
                <td>${escapar(item.descricao)}</td>
                <td>${fmt(limite)}</td>
                <td><input class="req-qtd" type="number" min="0" max="${limite}" step="any" value="${item.quantidade}" data-editar="${escapar(item.codigo)}" /></td>
                <td><button type="button" class="btn-incluir perigo" data-excluir="${escapar(item.codigo)}">Excluir</button></td>
            </tr>`;
            }).join("")}
            </tbody></table></div>`;
    }

    function campoQuantidade(codigo) {
        const alvo = chave(codigo);
        return [...document.querySelectorAll("[data-qtd]")].find((input) => chave(input.dataset.qtd) === alvo);
    }

    function baixaMarcada() {
        return Boolean(document.getElementById("baixaEstoque")?.checked);
    }

    function tetoItem(item) {
        if (baixaMarcada()) return Number(item.SALDO_PICKING != null ? item.SALDO_PICKING : item.saldoPicking) || 0;
        return Number(item.SALDO != null ? item.SALDO : item.saldo) || 0;
    }

    function incluir(codigo, quantidadeInformada) {
        const item = estoque.find((linha) => chave(linha.CODIGO) === chave(codigo));
        if (!item) return;
        const qtd = quantidadeInformada != null ? quantidadeInformada : numero(campoQuantidade(item.CODIGO)?.value);
        const teto = tetoItem(item);
        if (!(qtd > 0)) {
            avisar("Informe a quantidade do código " + item.CODIGO + ".", "erro");
            return;
        }
        if (qtd > teto + 0.0000001) {
            avisar(baixaMarcada()
                ? "Código " + item.CODIGO + ": no picking (endereço que começa com P) há " + fmt(teto) + ". A estante não entra na baixa."
                : "Código " + item.CODIGO + ": o máximo é o saldo disponível (" + fmt(item.SALDO) + ").", "erro");
            return;
        }
        pedido.set(chave(item.CODIGO), {
            codigo: String(item.CODIGO).trim(),
            descricao: item.DESCRICAO || "",
            saldo: Number(item.SALDO) || 0,
            saldoPicking: Number(item.SALDO_PICKING) || 0,
            quantidade: qtd,
        });
        avisar(pedido.size + " item(ns) na requisição.", "info");
        renderPedido();
        renderDisponivel();
    }

    document.getElementById("listaDisponivel").addEventListener("click", (e) => {
        const botao = e.target.closest("[data-incluir]");
        if (!botao) return;
        incluir(botao.dataset.incluir);
    });

    function aoFiltrarColuna(e) {
        const input = e.target.closest("[data-filtro-coluna]");
        if (!input || !Object.prototype.hasOwnProperty.call(filtrosColuna, input.dataset.filtroColuna)) return;
        filtrosColuna[input.dataset.filtroColuna] = input.value;
        renderDisponivel();
    }

    document.getElementById("listaDisponivel").addEventListener("input", aoFiltrarColuna);
    document.getElementById("listaDisponivel").addEventListener("search", aoFiltrarColuna);

    document.getElementById("listaDisponivel").addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        if (e.target.closest("[data-filtro-coluna]")) {
            e.preventDefault();
            return;
        }
        const input = e.target.closest("[data-qtd]");
        if (!input) return;
        e.preventDefault();
        incluir(input.dataset.qtd);
    });

    document.getElementById("listaPedido").addEventListener("change", (e) => {
        const input = e.target.closest("[data-editar]");
        if (!input) return;
        const atual = pedido.get(chave(input.dataset.editar));
        if (!atual) return;
        const qtd = numero(input.value);
        const teto = baixaMarcada() ? (Number(atual.saldoPicking) || 0) : atual.saldo;
        if (!(qtd > 0) || qtd > teto + 0.0000001) {
            input.value = atual.quantidade;
            avisar(baixaMarcada()
                ? "Código " + atual.codigo + ": no picking (endereço que começa com P) há " + fmt(teto) + "."
                : "Código " + atual.codigo + ": a quantidade fica maior que zero e até o saldo disponível (" + fmt(atual.saldo) + ").", "erro");
            return;
        }
        atual.quantidade = qtd;
        renderDisponivel();
    });

    document.getElementById("listaPedido").addEventListener("click", (e) => {
        const botao = e.target.closest("[data-excluir]");
        if (!botao) return;
        pedido.delete(chave(botao.dataset.excluir));
        avisar(pedido.size ? pedido.size + " item(ns) na requisição." : "", "info");
        renderPedido();
        renderDisponivel();
    });

    document.getElementById("listaPedido").addEventListener("keydown", (e) => {
        if (e.key === "Enter") e.preventDefault();
    });

    document.getElementById("filtroTextoReq").addEventListener("input", () => {
        if (estoque.length) renderDisponivel();
    });
    document.getElementById("filtroTextoReq").addEventListener("keydown", (e) => {
        if (e.key === "Enter") e.preventDefault();
    });

    async function carregarTipos() {
        try {
            const res = await fetch("/api/embalagem/relatorios?acao=tiposProduto");
            const data = await res.json();
            const select = document.getElementById("filtroTipoReq");
            (data.tipos || []).forEach((tipo) => {
                const option = document.createElement("option");
                option.value = tipo;
                option.textContent = tipo;
                select.appendChild(option);
            });
        } catch (_) { /* segue com todos os tipos */ }
    }

    document.getElementById("btnGerarLista").addEventListener("click", async () => {
        const botao = document.getElementById("btnGerarLista");
        const html = botao.innerHTML;
        botao.disabled = true;
        botao.innerHTML = '<i class="fa-solid fa-spinner sgc-giro"></i> Aguardando...';
        avisar("Aguardando... buscando os produtos com saldo. Não feche esta página.", "info");
        try {
            const params = new URLSearchParams({ acao: "itensDisponiveis" });
            const curva = document.getElementById("filtroCurvaReq").value;
            const tipo = document.getElementById("filtroTipoReq").value;
            if (curva) params.set("curvaABC", curva);
            if (tipo) params.set("tipoProduto", tipo);
            const res = await fetch("/api/embalagem/requisicao?" + params.toString(), { headers: authHeaders() });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Erro ao gerar a lista.");
            estoque = data.itens || [];
            avisar(
                estoque.length
                    ? estoque.length + " produto(s) com saldo. Filtre nas caixas do cabeçalho."
                    : "Nenhum produto ativo com saldo para esses filtros.",
                estoque.length ? "info" : "erro"
            );
            renderDisponivel();
        } catch (err) {
            avisar(err.message, "erro");
        } finally {
            botao.disabled = false;
            botao.innerHTML = html;
        }
    });

    window.SGCItensRequisicao = function () {
        if (!pedido.size) return { erro: "Inclua ao menos um item na requisição.", itens: [] };
        for (const item of pedido.values()) {
            const teto = baixaMarcada() ? (Number(item.saldoPicking) || 0) : item.saldo;
            if (!(item.quantidade > 0) || item.quantidade > teto + 0.0000001) {
                return {
                    erro: baixaMarcada()
                        ? "Código " + item.codigo + ": a quantidade passa do picking (endereço que começa com P, " + fmt(teto) + "). A estante não entra."
                        : "Código " + item.codigo + ": a quantidade passa do saldo disponível (" + fmt(item.saldo) + ")."
                };
            }
        }
        return {
            itens: [...pedido.values()].map((item) => ({
                CODIGO: item.codigo,
                DESCRICAO: item.descricao,
                QNT_REQ: item.quantidade,
            })),
        };
    };

    window.SGCLimparItensRequisicao = function () {
        pedido.clear();
        renderPedido();
        renderDisponivel();
        avisar("Requisição gerada. A lista de itens foi esvaziada.", "info");
    };

    const caixaBaixa = document.getElementById("baixaEstoque");
    if (caixaBaixa) {
        caixaBaixa.addEventListener("change", () => {
            renderDisponivel();
            renderPedido();
            if (!baixaMarcada()) {
                avisar(pedido.size ? pedido.size + " item(ns) na requisição." : "", "info");
                return;
            }
            const estoura = [...pedido.values()].filter((item) => item.quantidade > (Number(item.saldoPicking) || 0) + 0.0000001);
            avisar(estoura.length
                ? "A baixa sai do endereço que começa com P. Ajuste a quantidade: " + estoura.map((item) => item.codigo).join(", ") + "."
                : "Baixa de estoque: a quantidade sai só do picking, o endereço que começa com P.",
                estoura.length ? "erro" : "info");
        });
    }

    renderDisponivel();
    renderPedido();
    carregarTipos();
})();
