document.addEventListener('DOMContentLoaded', function() {
    const filtroCodigo = document.getElementById('filtroCodigo');
    const filtroDescricao = document.getElementById('filtroDescricao');
    const filtroCurva = document.getElementById('filtroCurva');
    const filtroAtivo = document.getElementById('filtroAtivo');
    const buscarBtn = document.getElementById('buscarBtn');
    const resultadosContainer = document.getElementById('resultadosContainer');
    const tabelaProdutos = document.getElementById('tabelaProdutos');
    const statusMessage = document.getElementById('statusMessage');

    let produtosCarregados = [];
    const ATRIBUTOS = {
        linha: { api: 'linhas', titulo: 'Linhas', pagina: '/shared/cadastros/cadastroLinhas.html' },
        marca: { api: 'marcas', titulo: 'Marcas', pagina: '/shared/cadastros/cadastroMarcas.html' },
        modelo: { api: 'modelos', titulo: 'Modelos', pagina: '/shared/cadastros/cadastroModelos.html' },
    };
    let listasAtributo = { linha: [], marca: [], modelo: [] };
    let gestorChave = null;

    function escaparHtml(valor) {
        return String(valor)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/"/g, '&quot;');
    }

    const LIMITE_FOTO = 3 * 1024 * 1024;
    const MAX_FOTOS = 6;
    let fotosNovas = [];
    let fotosEdit = [];
    let fotosEditIgnoradas = new Set();
    let geracaoFoto = 0;

    function lerArquivo(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Não foi possível ler a foto."));
            reader.readAsDataURL(file);
        });
    }

    function soltarUrl(url) {
        if (url) URL.revokeObjectURL(url);
    }

    function soltarLista(lista) {
        lista.forEach((foto) => soltarUrl(foto.url));
    }

    function validarArquivoFoto(file) {
        if (!file || !file.size) throw new Error("Foto vazia.");
        if (file.size > LIMITE_FOTO) throw new Error("A foto passa de 3 MB.");
    }

    async function postarFoto(acao, body) {
        const res = await fetch("/api/shared/cadastros?tipo=produtos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ acao, ...body }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Não foi possível salvar a foto.");
        return data;
    }

    async function enviarFotoProduto(codigo, file) {
        validarArquivoFoto(file);
        const data = await lerArquivo(file);
        return postarFoto("foto", { codigo, nome: file.name, mime: file.type || "", data });
    }

    function marcarIconeFoto(codigo, tem) {
        const produto = produtosCarregados.find((p) => p.CODIGO === codigo);
        if (produto) produto.TEM_FOTO = tem ? 1 : 0;
        const celula = document.querySelector(`#tabelaProdutos tr[data-codigo="${CSS.escape(codigo)}"] .col-foto`);
        if (celula) celula.innerHTML = tem ? '<i class="fa-solid fa-camera" title="Com foto"></i>' : "";
    }

    function pintarFotos(prefixo) {
        const lista = prefixo === "novo" ? fotosNovas : fotosEdit;
        const box = document.getElementById(prefixo + "Fotos");
        const vazio = document.getElementById(prefixo + "FotoVazio");
        const botao = document.getElementById(prefixo === "novo" ? "btnNovoFoto" : "btnEditFoto");
        if (!box) return;
        box.replaceChildren();
        lista.forEach((foto, indice) => {
            const item = document.createElement("div");
            item.className = "prod-foto-item";
            const img = document.createElement("img");
            img.alt = "Foto " + (indice + 1) + " do produto";
            img.src = foto.url;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "prod-foto-x";
            btn.setAttribute("aria-label", "Remover foto " + (indice + 1));
            btn.textContent = "×";
            btn.addEventListener("click", () => {
                if (prefixo === "novo") removerFotoNova(indice);
                else removerFotoEdit(foto.id);
            });
            item.append(img, btn);
            box.append(item);
        });
        if (vazio) vazio.hidden = lista.length > 0;
        if (botao) botao.disabled = lista.length >= MAX_FOTOS;
    }

    function separarArquivos(files, jaTem) {
        const aceitos = [];
        const erros = [];
        for (const file of files) {
            if (jaTem + aceitos.length >= MAX_FOTOS) {
                erros.push("O limite é de 6 fotos por produto.");
                break;
            }
            try {
                validarArquivoFoto(file);
                aceitos.push(file);
            } catch (err) {
                erros.push((file.name || "Foto") + ": " + err.message);
            }
        }
        return { aceitos, erros };
    }

    function limparFotosNovas() {
        soltarLista(fotosNovas);
        fotosNovas = [];
        pintarFotos("novo");
        const input = document.getElementById("novoFotoArquivo");
        if (input) input.value = "";
    }

    function removerFotoNova(indice) {
        const foto = fotosNovas[indice];
        if (!foto) return;
        soltarUrl(foto.url);
        fotosNovas.splice(indice, 1);
        pintarFotos("novo");
    }

    function incluirFotosNovas(files) {
        const { aceitos, erros } = separarArquivos(files, fotosNovas.length);
        aceitos.forEach((file) => {
            fotosNovas.push({ file, url: URL.createObjectURL(file) });
        });
        pintarFotos("novo");
        return erros;
    }

    function opcoesSelect(select, itens, atual) {
        const valor = atual || '';
        const nomes = itens.map((item) => item.nome);
        const fora = valor && !nomes.includes(valor);
        select.innerHTML = `<option value="">—</option>` +
            nomes.map((nome) => `<option value="${escaparHtml(nome)}">${escaparHtml(nome)}</option>`).join('') +
            (fora ? `<option value="${escaparHtml(valor)}">${escaparHtml(valor)} (não cadastrado)</option>` : '');
        select.value = valor;
    }

    async function carregarListas() {
        const pares = await Promise.all(Object.entries(ATRIBUTOS).map(async ([chave, cfg]) => {
            const res = await fetch('/api/shared/cadastros?tipo=' + cfg.api);
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Erro ao carregar ' + cfg.titulo);
            return [chave, data.itens || []];
        }));
        pares.forEach(([chave, itens]) => { listasAtributo[chave] = itens; });
    }

    function aplicarListas(valores) {
        opcoesSelect(document.getElementById('novoLinha'), listasAtributo.linha, valores.novoLinha);
        opcoesSelect(document.getElementById('novoMarca'), listasAtributo.marca, valores.novoMarca);
        opcoesSelect(document.getElementById('novoModelo'), listasAtributo.modelo, valores.novoModelo);
        opcoesSelect(document.getElementById('editLinha'), listasAtributo.linha, valores.editLinha);
        opcoesSelect(document.getElementById('editMarca'), listasAtributo.marca, valores.editMarca);
        opcoesSelect(document.getElementById('editModelo'), listasAtributo.modelo, valores.editModelo);
    }

    function valoresAtuais() {
        const ler = (id) => document.getElementById(id).value;
        return {
            novoLinha: ler('novoLinha'), novoMarca: ler('novoMarca'), novoModelo: ler('novoModelo'),
            editLinha: ler('editLinha'), editMarca: ler('editMarca'), editModelo: ler('editModelo'),
        };
    }

    function mostrarAba(raiz, nome) {
        raiz.querySelectorAll('.prod-tab').forEach((botao) => {
            const ativo = botao.dataset.tab === nome;
            botao.classList.toggle('active', ativo);
            botao.setAttribute('aria-selected', ativo ? 'true' : 'false');
        });
        raiz.querySelectorAll('.prod-panel').forEach((painel) => {
            painel.hidden = painel.dataset.panel !== nome;
        });
    }

    function ligarAbas(raiz) {
        raiz.querySelectorAll('.prod-tab').forEach((botao) => {
            botao.addEventListener('click', () => mostrarAba(raiz, botao.dataset.tab));
        });
    }

    function lerPlano(prefixo) {
        const valor = (id) => document.getElementById(prefixo + id).value.trim();
        return {
            linha: valor('Linha'),
            marca: valor('Marca'),
            modelo: valor('Modelo'),
            cor: valor('Cor'),
            ean: valor('Ean'),
            ncm: valor('Ncm'),
            sapVivo: valor('SapVivo'),
            codClaro: valor('CodClaro'),
        };
    }

    function preencherPlano(prefixo, produto) {
        opcoesSelect(document.getElementById(prefixo + 'Linha'), listasAtributo.linha, produto?.PLN_LINHA || '');
        opcoesSelect(document.getElementById(prefixo + 'Marca'), listasAtributo.marca, produto?.PLN_MARCA || '');
        opcoesSelect(document.getElementById(prefixo + 'Modelo'), listasAtributo.modelo, produto?.PLN_MODELO || '');
        const campos = {
            Cor: produto?.PLN_COR,
            Ean: produto?.PLN_EAN,
            Ncm: produto?.PLN_NCM,
            SapVivo: produto?.PLN_SAP_VIVO,
            CodClaro: produto?.PLN_COD_CLARO,
        };
        Object.entries(campos).forEach(([id, valor]) => {
            document.getElementById(prefixo + id).value = valor || '';
        });
    }

    buscarBtn.addEventListener('click', buscarProdutos);

    // Permite buscar ao pressionar Enter nos campos de filtro
    filtroCodigo.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') buscarProdutos();
    });
    filtroDescricao.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') buscarProdutos();
    });

    // ── Modal Novo Produto ─────────────────────────────
    const modalNovoProduto = document.getElementById('modalNovoProduto');
    const btnNovoProduto = document.getElementById('btnNovoProduto');
    const btnFecharModal = document.getElementById('btnFecharModal');
    const btnCancelarNovo = document.getElementById('btnCancelarNovo');
    const btnSalvarNovo = document.getElementById('btnSalvarNovo');
    const novoCodigo = document.getElementById('novoCodigo');
    const novoDescricao = document.getElementById('novoDescricao');
    const novoTipo = document.getElementById('novoTipo');
    const modalMsg = document.getElementById('modalMsg');

    async function abrirModal() {
        novoCodigo.value = '';
        novoDescricao.value = '';
        novoTipo.value = 'EMBALAGEM';
        try { await carregarListas(); } catch (_) { /* a lista fica vazia e o valor atual continua */ }
        preencherPlano('novo', null);
        mostrarAba(modalNovoProduto, 'geral');
        modalMsg.textContent = '';
        modalMsg.style.color = '';
        limparFotosNovas();
        modalNovoProduto.style.display = 'flex';
        setTimeout(() => novoCodigo.focus(), 50);
    }
    function fecharModal() {
        limparFotosNovas();
        modalNovoProduto.style.display = 'none';
    }
    if (btnNovoProduto) btnNovoProduto.addEventListener('click', abrirModal);
    if (btnFecharModal) btnFecharModal.addEventListener('click', fecharModal);
    if (btnCancelarNovo) btnCancelarNovo.addEventListener('click', fecharModal);
    modalNovoProduto.addEventListener('click', (e) => {
        if (e.target === modalNovoProduto) fecharModal();
    });

    async function salvarNovoProduto() {
        const codigo = novoCodigo.value.trim();
        const descricao = novoDescricao.value.trim();
        const tipo = novoTipo.value;

        if (!codigo || !descricao || !tipo) {
            modalMsg.style.color = '#c62828';
            modalMsg.textContent = 'Preencha todos os campos.';
            return;
        }

        btnSalvarNovo.disabled = true;
        modalMsg.style.color = '#1976d2';
        modalMsg.textContent = 'Criando produto...';

        try {
            const res = await fetch('/api/shared/cadastros?tipo=produtos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ acao: 'criar', codigo, descricao, tipo, ...lerPlano('novo') })
            });
            const data = await res.json();
            if (!res.ok) {
                modalMsg.style.color = '#c62828';
                modalMsg.textContent = data.message || 'Erro ao criar produto.';
                return;
            }
            let avisoFoto = '';
            if (fotosNovas.length) {
                modalMsg.textContent = 'Enviando as fotos...';
                const falhas = [];
                for (const item of fotosNovas) {
                    try {
                        await enviarFotoProduto(codigo, item.file);
                    } catch (errFoto) {
                        falhas.push((item.file.name || 'Foto') + ': ' + errFoto.message);
                    }
                }
                if (falhas.length) avisoFoto = ' Algumas fotos não foram salvas: ' + falhas.join('; ');
            }
            modalMsg.style.color = avisoFoto ? '#e65100' : '#2e7d32';
            modalMsg.textContent = (data.message || 'Produto criado com sucesso!') + avisoFoto;
            mostrarMensagem(`Produto ${codigo} criado com sucesso!` + avisoFoto, avisoFoto ? 'info' : 'success');
            setTimeout(async () => {
                fecharModal();
                filtroCodigo.value = codigo;
                await buscarProdutos();
                if (avisoFoto) mostrarMensagem(`Produto ${codigo} criado.` + avisoFoto, 'info');
            }, avisoFoto ? 1600 : 800);
        } catch (err) {
            modalMsg.style.color = '#c62828';
            modalMsg.textContent = 'Erro: ' + err.message;
        } finally {
            btnSalvarNovo.disabled = false;
        }
    }
    document.getElementById("btnNovoFoto").addEventListener("click", () => {
        document.getElementById("novoFotoArquivo").click();
    });
    document.getElementById("novoFotoArquivo").addEventListener("change", (e) => {
        const files = e.target.files ? [...e.target.files] : [];
        e.target.value = "";
        if (!files.length) return;
        const erros = incluirFotosNovas(files);
        modalMsg.style.color = erros.length ? "#c62828" : "";
        modalMsg.textContent = erros.join(" ");
    });
    document.getElementById("btnEditFoto").addEventListener("click", () => {
        document.getElementById("editFotoArquivo").click();
    });
    document.getElementById("editFotoArquivo").addEventListener("change", async (e) => {
        const files = e.target.files ? [...e.target.files] : [];
        e.target.value = "";
        if (!files.length || !produtoEmEdicao) return;
        const { aceitos, erros } = separarArquivos(files, fotosEdit.length);
        if (!aceitos.length) {
            editModalMsg.style.color = "#c62828";
            editModalMsg.textContent = erros.join(" ");
            return;
        }
        const botao = document.getElementById("btnEditFoto");
        botao.disabled = true;
        editModalMsg.style.color = "#1976d2";
        editModalMsg.textContent = "Enviando as fotos...";
        try {
            for (const file of aceitos) {
                const salva = await enviarFotoProduto(produtoEmEdicao.CODIGO, file);
                fotosEdit.push({ id: salva.id, url: URL.createObjectURL(file) });
                pintarFotos("edit");
            }
            if (aceitos.length) marcarIconeFoto(produtoEmEdicao.CODIGO, true);
            const salvas = aceitos.length === 1 ? "Foto salva." : "Fotos salvas.";
            editModalMsg.style.color = erros.length ? "#c62828" : "#2e7d32";
            editModalMsg.textContent = erros.length ? salvas + " " + erros.join(" ") : salvas;
        } catch (err) {
            editModalMsg.style.color = "#c62828";
            editModalMsg.textContent = err.message;
            pintarFotos("edit");
        } finally {
            botao.disabled = fotosEdit.length >= MAX_FOTOS;
        }
    });
    if (btnSalvarNovo) btnSalvarNovo.addEventListener('click', salvarNovoProduto);
    ligarAbas(modalNovoProduto);
    novoCodigo.addEventListener('keypress', (e) => { if (e.key === 'Enter') salvarNovoProduto(); });

    async function buscarProdutos() {
        const codigo = filtroCodigo.value.trim();
        const descricao = filtroDescricao.value.trim();
        const curva = filtroCurva.value;
        const ativo = filtroAtivo.value;

        mostrarMensagem('Buscando produtos...', 'info');
        buscarBtn.disabled = true;

        try {
            let url = '/api/shared/cadastros?tipo=produtos&acao=listar';
            if (codigo) url += `&codigo=${encodeURIComponent(codigo)}`;
            if (descricao) url += `&descricao=${encodeURIComponent(descricao)}`;
            if (curva) url += `&curva=${curva}`;
            if (ativo) url += `&ativo=${ativo}`;

            console.log('🔍 URL da requisição:', url);

            const response = await fetch(url);

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Erro ao buscar produtos');
            }

            const resultado = await response.json();
            produtosCarregados = resultado.produtos;

            console.log('✅ Produtos encontrados:', produtosCarregados.length);
            if (produtosCarregados.length > 0) {
                console.log('🔍 Exemplo de produto:', produtosCarregados[0]);
                console.log('🔍 ATIVO do primeiro produto:', produtosCarregados[0].ATIVO, 'tipo:', typeof produtosCarregados[0].ATIVO);
                console.log('🔍 ATIVO stringified:', JSON.stringify(produtosCarregados[0].ATIVO));
                console.log('🔍 ATIVO com Number():', Number(produtosCarregados[0].ATIVO));
                console.log('🔍 ATIVO com parseInt():', parseInt(produtosCarregados[0].ATIVO));
            }
            
            // Converte ATIVO de Buffer para número
            produtosCarregados.forEach(p => {
                if (p.ATIVO && p.ATIVO.type === 'Buffer' && p.ATIVO.data) {
                    p.ATIVO = p.ATIVO.data[0]; // Extrai o valor do Buffer
                }
            });
            
            console.log('✅ Após conversão - ATIVO do primeiro produto:', produtosCarregados[0]?.ATIVO);

            if (produtosCarregados.length === 0) {
                mostrarMensagem('Nenhum produto encontrado com os filtros informados.', 'error');
                resultadosContainer.style.display = 'none';
                buscarBtn.disabled = false;
                return;
            }

            renderizarTabela();
            resultadosContainer.style.display = 'block';
            mostrarMensagem(`${produtosCarregados.length} produto(s) encontrado(s).`, 'success');

        } catch (error) {
            console.error('❌ Erro ao buscar produtos:', error);
            mostrarMensagem(`Erro ao buscar produtos: ${error.message}`, 'error');
        } finally {
            buscarBtn.disabled = false;
        }
    }

    function renderizarTabela() {
        if (produtosCarregados.length === 0) {
            tabelaProdutos.innerHTML = '<p class="info-message">Nenhum produto encontrado.</p>';
            return;
        }

        const html = `
            <table>
                <thead>
                    <tr>
                        <th>Código</th>
                        <th class="col-foto">Foto</th>
                        <th>Descrição</th>
                        <th>Tipo</th>
                        <th style="width: 200px;">Curva ABC</th>
                        <th style="width: 150px;">Status</th>
                        <th style="width: 60px;"></th>
                    </tr>
                </thead>
                <tbody>
                    ${produtosCarregados.map((produto) => {
                        const curvaAtual = produto.CURVA_A_B_C || 'C';
                        // ATIVO já foi convertido de Buffer para número
                        const ativoAtual = produto.ATIVO !== undefined ? produto.ATIVO : 1;
                        
                        return `
                        <tr data-codigo="${produto.CODIGO}">
                            <td><strong>${produto.CODIGO}</strong></td>
                            <td class="col-foto">${produto.TEM_FOTO ? '<i class="fa-solid fa-camera" title="Com foto"></i>' : ''}</td>
                            <td>${produto.DESCRICAO || 'SEM DESCRIÇÃO'}</td>
                            <td>${produto.TIPO || 'N/A'}</td>
                            <td>
                                <select 
                                    class="select-curva" 
                                    data-codigo="${produto.CODIGO}"
                                    data-original="${produto.CURVA_A_B_C || 'C'}"
                                    style="width: 100%; padding: 8px; font-size: 16px; border-radius: 5px; border: 1px solid #ccc;"
                                >
                                    <option value="A" ${curvaAtual === 'A' ? 'selected' : ''}>A - Alta prioridade</option>
                                    <option value="B" ${curvaAtual === 'B' ? 'selected' : ''}>B - Média prioridade</option>
                                    <option value="C" ${curvaAtual === 'C' ? 'selected' : ''}>C - Baixa prioridade</option>
                                </select>
                            </td>
                            <td>
                                <select 
                                    class="select-ativo" 
                                    data-codigo="${produto.CODIGO}"
                                    data-original="${produto.ATIVO !== undefined ? produto.ATIVO : 1}"
                                    style="width: 100%; padding: 8px; font-size: 16px; border-radius: 5px; border: 1px solid #ccc;"
                                >
                                    <option value="1" ${ativoAtual == 1 ? 'selected' : ''}>✅ Ativo</option>
                                    <option value="0" ${ativoAtual == 0 ? 'selected' : ''}>❌ Inativo</option>
                                </select>
                            </td>
                            <td style="text-align:center;">
                                <button class="btn-editar-produto" data-codigo="${produto.CODIGO}" title="Editar produto"
                                    style="background:none; border:1px solid #1976d2; color:#1976d2; border-radius:6px; padding:6px 10px; cursor:pointer; font-size:15px;">
                                    <i class="fa-solid fa-pen-to-square"></i>
                                </button>
                            </td>
                    `}).join('')}
                </tbody>
            </table>
        `;

        tabelaProdutos.innerHTML = html;

        // Adiciona event listeners para os selects - salvamento automático
        document.querySelectorAll('.select-curva, .select-ativo').forEach(select => {
            select.addEventListener('change', async (e) => {
                const codigo = e.target.dataset.codigo;
                const novoValor = e.target.value;
                const tipoCampo = e.target.classList.contains('select-curva') ? 'curva' : 'ativo';
                const linha = e.target.closest('tr');

                const produto = produtosCarregados.find(p => p.CODIGO === codigo);
                if (!produto) return;

                // Desabilita o select durante o salvamento
                e.target.disabled = true;
                linha.style.backgroundColor = '#e3f2fd'; // Azul claro = salvando

                try {
                    // Prepara os dados para salvar
                    const alteracao = {
                        codigo: codigo,
                        curva: tipoCampo === 'curva' ? novoValor : (produto.CURVA_A_B_C || 'C'),
                        ativo: tipoCampo === 'ativo' ? parseInt(novoValor) : (produto.ATIVO !== undefined ? produto.ATIVO : 1)
                    };

                    // Salva automaticamente
                    const response = await fetch('/api/shared/cadastros?tipo=produtos', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            acao: 'atualizar',
                            alteracoes: [alteracao]
                        })
                    });

                    if (!response.ok) {
                        const errorData = await response.json();
                        throw new Error(errorData.message || 'Erro ao salvar');
                    }

                    // Atualiza o produto na memória
                    if (tipoCampo === 'curva') {
                        produto.CURVA_A_B_C = novoValor;
                    } else {
                        produto.ATIVO = parseInt(novoValor);
                    }

                    // Atualiza o data-original
                    e.target.dataset.original = novoValor;

                    // Feedback visual de sucesso
                    linha.style.backgroundColor = '#d4edda'; // Verde = sucesso
                    
                    // Adiciona ícone de confirmação ao lado do select
                    const iconeSucesso = document.createElement('span');
                    iconeSucesso.innerHTML = ' ✅';
                    iconeSucesso.style.cssText = 'color: #28a745; font-size: 20px; margin-left: 8px; animation: pulseSuccess 0.5s ease-in-out;';
                    e.target.parentNode.appendChild(iconeSucesso);
                    
                    setTimeout(() => {
                        linha.style.backgroundColor = '';
                        iconeSucesso.remove();
                    }, 2000);

                    mostrarMensagem('💾 Alteração salva com sucesso!', 'success');

                } catch (error) {
                    console.error('Erro ao salvar:', error);
                    mostrarMensagem('❌ Erro ao salvar: ' + error.message, 'error');
                    linha.style.backgroundColor = '#f8d7da'; // Vermelho = erro
                    
                    // Reverte o valor em caso de erro
                    e.target.value = e.target.dataset.original;
                } finally {
                    // Reabilita o select
                    e.target.disabled = false;
                }
            });
        });
        // Botoes editar
        document.querySelectorAll('.btn-editar-produto').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const codigo = btn.dataset.codigo;
                const produto = produtosCarregados.find(p => p.CODIGO === codigo);
                if (produto) abrirModalEditar(produto);
            });
        });
    }

    // ── Modal Editar Produto ─────────────────────────────
    const modalEditar       = document.getElementById('modalEditarProduto');
    const btnFecharEditar   = document.getElementById('btnFecharEditar');
    const btnCancelarEditar = document.getElementById('btnCancelarEditar');
    const btnSalvarEditar   = document.getElementById('btnSalvarEditar');
    const editCodigo        = document.getElementById('editCodigo');
    const editDescricao     = document.getElementById('editDescricao');
    const editTipo          = document.getElementById('editTipo');
    const editCurva         = document.getElementById('editCurva');
    const editAtivo         = document.getElementById('editAtivo');
    const editEstoqueMinimo = document.getElementById('editEstoqueMinimo');
    const editEstoqueIdeal  = document.getElementById('editEstoqueIdeal');
    const editEstoqueMaximo = document.getElementById('editEstoqueMaximo');
    const editModalMsg      = document.getElementById('editModalMsg');
    let produtoEmEdicao     = null;

    async function abrirModalEditar(produto) {
        produtoEmEdicao = produto;
        editCodigo.value    = produto.CODIGO;
        editDescricao.value = produto.DESCRICAO || '';
        editTipo.value      = produto.TIPO || 'OUTROS';
        editCurva.value     = produto.CURVA_A_B_C || 'C';
        editAtivo.value     = (produto.ATIVO !== undefined ? produto.ATIVO : 1).toString();
        editEstoqueMinimo.value = produto.ESTOQUE_MINIMO ?? '';
        editEstoqueIdeal.value  = produto.ESTOQUE_IDEAL ?? '';
        editEstoqueMaximo.value = produto.ESTOQUE_MAXIMO ?? '';
        try { await carregarListas(); } catch (_) { /* mantém a última lista */ }
        preencherPlano('edit', produto);
        mostrarAba(modalEditar, 'geral');
        editModalMsg.textContent = '';
        modalEditar.style.display = 'flex';
        carregarFotosEdicao(produto.CODIGO);
        setTimeout(() => editDescricao.focus(), 50);
    }
    async function removerFotoEdit(id) {
        if (!produtoEmEdicao || !id) return;
        if (!window.confirm("Remover esta foto?")) return;
        editModalMsg.style.color = "#1976d2";
        editModalMsg.textContent = "Removendo a foto...";
        try {
            const resultado = await postarFoto("excluirFoto", { codigo: produtoEmEdicao.CODIGO, id });
            fotosEditIgnoradas.add(id);
            const idx = fotosEdit.findIndex((foto) => foto.id === id);
            if (idx >= 0) {
                soltarUrl(fotosEdit[idx].url);
                fotosEdit.splice(idx, 1);
            }
            pintarFotos("edit");
            marcarIconeFoto(produtoEmEdicao.CODIGO, !!resultado.temFoto);
            editModalMsg.style.color = "#2e7d32";
            editModalMsg.textContent = "Foto removida.";
        } catch (err) {
            editModalMsg.style.color = "#c62828";
            editModalMsg.textContent = err.message;
        }
    }
    async function carregarFotosEdicao(codigo) {
        const geracao = ++geracaoFoto;
        soltarLista(fotosEdit);
        fotosEdit = [];
        fotosEditIgnoradas = new Set();
        pintarFotos("edit");
        try {
            const res = await fetch(`/api/shared/cadastros?tipo=produtos&acao=fotos&codigo=${encodeURIComponent(codigo)}`);
            if (geracao !== geracaoFoto) return;
            if (!res.ok) return;
            const data = await res.json();
            const metas = data.fotos || [];
            const baixadas = await Promise.all(metas.map(async (meta) => {
                const imgRes = await fetch(`/api/shared/cadastros?tipo=produtos&acao=foto&codigo=${encodeURIComponent(codigo)}&id=${encodeURIComponent(meta.id)}`);
                if (!imgRes.ok) return null;
                const blob = await imgRes.blob();
                return { id: meta.id, url: URL.createObjectURL(blob) };
            }));
            if (geracao !== geracaoFoto) {
                baixadas.forEach((foto) => { if (foto) soltarUrl(foto.url); });
                return;
            }
            const atuais = new Set(fotosEdit.map((foto) => foto.id));
            baixadas.forEach((foto) => {
                if (!foto) return;
                if (atuais.has(foto.id) || fotosEditIgnoradas.has(foto.id)) soltarUrl(foto.url);
                else fotosEdit.push(foto);
            });
            pintarFotos("edit");
            marcarIconeFoto(codigo, fotosEdit.length > 0);
        } catch (_) { /* a ficha abre mesmo sem as miniaturas */ }
    }
    function fecharModalEditar() {
        geracaoFoto += 1;
        soltarLista(fotosEdit);
        fotosEdit = [];
        modalEditar.style.display = 'none';
        produtoEmEdicao = null;
    }
    ligarAbas(modalEditar);
    if (btnFecharEditar)   btnFecharEditar.addEventListener('click', fecharModalEditar);
    if (btnCancelarEditar) btnCancelarEditar.addEventListener('click', fecharModalEditar);
    modalEditar.addEventListener('click', (e) => { if (e.target === modalEditar) fecharModalEditar(); });

    if (btnSalvarEditar) btnSalvarEditar.addEventListener('click', async () => {
        const descricao = editDescricao.value.trim();
        if (!descricao) {
            editModalMsg.style.color = '#c62828';
            editModalMsg.textContent = 'Descrição não pode ser vazia.';
            return;
        }
        btnSalvarEditar.disabled = true;
        editModalMsg.style.color = '#1976d2';
        editModalMsg.textContent = 'Salvando...';
        try {
            const res = await fetch('/api/shared/cadastros?tipo=produtos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    acao: 'atualizar',
                    alteracoes: [{
                        codigo: produtoEmEdicao.CODIGO,
                        descricao: descricao,
                        tipo: editTipo.value,
                        curva: editCurva.value,
                        ativo: parseInt(editAtivo.value),
                        estoqueMinimo: normalizarNumeroCampo(editEstoqueMinimo.value),
                        estoqueIdeal: normalizarNumeroCampo(editEstoqueIdeal.value),
                        estoqueMaximo: normalizarNumeroCampo(editEstoqueMaximo.value),
                        ...lerPlano('edit')
                    }]
                })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Erro ao salvar');
            // Atualiza produto na memória e na tabela
            produtoEmEdicao.DESCRICAO  = descricao;
            produtoEmEdicao.TIPO       = editTipo.value;
            produtoEmEdicao.CURVA_A_B_C = editCurva.value;
            produtoEmEdicao.ATIVO      = parseInt(editAtivo.value);
            produtoEmEdicao.ESTOQUE_MINIMO = normalizarNumeroCampo(editEstoqueMinimo.value);
            produtoEmEdicao.ESTOQUE_IDEAL  = normalizarNumeroCampo(editEstoqueIdeal.value);
            produtoEmEdicao.ESTOQUE_MAXIMO = normalizarNumeroCampo(editEstoqueMaximo.value);
            const planoSalvo = lerPlano('edit');
            produtoEmEdicao.PLN_LINHA = planoSalvo.linha;
            produtoEmEdicao.PLN_MARCA = planoSalvo.marca;
            produtoEmEdicao.PLN_MODELO = planoSalvo.modelo;
            produtoEmEdicao.PLN_COR = planoSalvo.cor;
            produtoEmEdicao.PLN_EAN = planoSalvo.ean;
            produtoEmEdicao.PLN_NCM = planoSalvo.ncm;
            produtoEmEdicao.PLN_SAP_VIVO = planoSalvo.sapVivo;
            produtoEmEdicao.PLN_COD_CLARO = planoSalvo.codClaro;
            editModalMsg.style.color = '#2e7d32';
            editModalMsg.textContent = 'Salvo com sucesso!';
            mostrarMensagem('Produto atualizado com sucesso!', 'success');
            setTimeout(() => { fecharModalEditar(); renderizarTabela(); }, 700);
        } catch (err) {
            editModalMsg.style.color = '#c62828';
            editModalMsg.textContent = 'Erro: ' + err.message;
        } finally {
            btnSalvarEditar.disabled = false;
        }
    });

    const modalGestor = document.getElementById('modalGestor');
    const gestorTitulo = document.getElementById('gestorTitulo');
    const gestorLista = document.getElementById('gestorLista');
    const gestorNome = document.getElementById('gestorNome');
    const gestorMsg = document.getElementById('gestorMsg');
    const gestorAbrir = document.getElementById('gestorAbrir');
    const gestorForm = document.getElementById('gestorForm');

    function gestorAviso(texto, cor) {
        gestorMsg.style.color = cor || '#333';
        gestorMsg.textContent = texto || '';
    }

    function desenharGestor() {
        const itens = listasAtributo[gestorChave] || [];
        if (!itens.length) {
            gestorLista.innerHTML = '<p>Nenhum item cadastrado.</p>';
            return;
        }
        gestorLista.innerHTML = itens.map((item) => `
            <div class="gestor-item" data-id="${item.id}" data-nome="${escaparHtml(item.nome)}">
                <input type="text" value="${escaparHtml(item.nome)}" />
                <button type="button" class="btn-texto" data-acao="salvar">Salvar</button>
                <button type="button" class="btn-texto perigo" data-acao="excluir">Excluir</button>
            </div>
        `).join('');
    }

    async function abrirGestor(chave) {
        gestorChave = chave;
        const cfg = ATRIBUTOS[chave];
        gestorTitulo.textContent = cfg.titulo;
        gestorAbrir.href = cfg.pagina;
        gestorAbrir.textContent = 'Abrir a tela de ' + cfg.titulo;
        gestorNome.value = '';
        gestorAviso('');
        try { await carregarListas(); } catch (err) { gestorAviso(err.message, '#c62828'); }
        aplicarListas(valoresAtuais());
        desenharGestor();
        modalGestor.style.display = 'flex';
        gestorNome.focus();
    }

    async function acaoGestor(acao, body, substituir) {
        const cfg = ATRIBUTOS[gestorChave];
        const valores = valoresAtuais();
        if (substituir) {
            Object.keys(valores).forEach((chave) => {
                if (valores[chave] === substituir.de) valores[chave] = substituir.para;
            });
        }
        const res = await fetch('/api/shared/cadastros?tipo=' + cfg.api, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ acao, ...body }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || 'Erro ao salvar.');
        await carregarListas();
        aplicarListas(valores);
        desenharGestor();
    }

    document.body.addEventListener('click', (e) => {
        const botao = e.target.closest('.btn-gerir');
        if (!botao) return;
        abrirGestor(botao.dataset.attr);
    });
    document.getElementById('btnFecharGestor').addEventListener('click', () => {
        modalGestor.style.display = 'none';
    });
    modalGestor.addEventListener('click', (e) => {
        if (e.target === modalGestor) modalGestor.style.display = 'none';
    });
    gestorForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const nome = gestorNome.value.trim();
        if (!nome) {
            gestorAviso('Informe o nome.', '#c62828');
            return;
        }
        try {
            await acaoGestor('criar', { nome });
            gestorNome.value = '';
            gestorAviso('Cadastrado.', '#2e7d32');
        } catch (err) {
            gestorAviso(err.message, '#c62828');
        }
    });
    gestorLista.addEventListener('click', async (e) => {
        const botao = e.target.closest('button');
        const linha = e.target.closest('.gestor-item');
        if (!botao || !linha) return;
        const id = Number(linha.dataset.id);
        const nome = linha.querySelector('input').value.trim();
        try {
            if (botao.dataset.acao === 'excluir') {
                if (!window.confirm('Excluir este item?')) return;
                await acaoGestor('excluir', { id });
                gestorAviso('Excluído.', '#2e7d32');
                return;
            }
            if (!nome) {
                gestorAviso('Informe o nome.', '#c62828');
                return;
            }
            await acaoGestor('atualizar', { id, nome }, { de: linha.dataset.nome, para: nome });
            gestorAviso('Salvo.', '#2e7d32');
        } catch (err) {
            gestorAviso(err.message, '#c62828');
        }
    });

    const COLUNAS_CSV = [
        ['codigo', 'CODIGO'],
        ['descricao', 'DESCRICAO'],
        ['linha', 'PLN_LINHA'],
        ['marca', 'PLN_MARCA'],
        ['modelo', 'PLN_MODELO'],
        ['cor', 'PLN_COR'],
        ['ean', 'PLN_EAN'],
        ['ncm', 'PLN_NCM'],
        ['sap vivo', 'PLN_SAP_VIVO'],
        ['cod claro', 'PLN_COD_CLARO'],
    ];
    const CAMPOS_CSV = {
        linha: 'linha',
        marca: 'marca',
        modelo: 'modelo',
        cor: 'cor',
        ean: 'ean',
        ncm: 'ncm',
        'sap vivo': 'sapVivo',
        'sapvivo': 'sapVivo',
        'cod claro': 'codClaro',
        'codclaro': 'codClaro',
        'codigo claro': 'codClaro',
    };

    function semAcentoCsv(valor) {
        return String(valor ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
    }

    function lerPlanilha(texto) {
        const raw = String(texto || '').replace(/^\uFEFF/, '');
        const primeira = raw.split(/\r?\n/, 1)[0] || '';
        const delim = primeira.split(';').length >= primeira.split(',').length ? ';' : ',';
        const rows = [];
        let row = [];
        let cell = '';
        let quoted = false;
        let numeroLinha = 1;
        function fechaLinha() {
            row.push(cell);
            row.linhaArquivo = numeroLinha;
            numeroLinha += 1;
            if (row.some((celula) => String(celula).trim())) rows.push(row);
            row = [];
            cell = '';
        }
        for (let i = 0; i < raw.length; i++) {
            const ch = raw[i];
            if (quoted) {
                if (ch === '"') {
                    if (raw[i + 1] === '"') { cell += '"'; i++; }
                    else quoted = false;
                } else cell += ch;
            } else if (ch === '"') quoted = true;
            else if (ch === delim) { row.push(cell); cell = ''; }
            else if (ch === '\n') fechaLinha();
            else if (ch !== '\r') cell += ch;
        }
        if (cell.length || row.length) fechaLinha();
        return rows;
    }

    function itensDasLinhas(rows) {
        if (!rows.length) throw new Error('O arquivo está vazio.');
        const cabecalho = rows[0].map((coluna) => semAcentoCsv(coluna).replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim());
        const mapa = cabecalho.map((coluna) => {
            if (coluna === 'codigo' || coluna === 'codigo produto') return 'codigo';
            return CAMPOS_CSV[coluna] || '';
        });
        if (!mapa.includes('codigo')) throw new Error('O arquivo precisa da coluna codigo.');
        if (!mapa.some((coluna) => coluna && coluna !== 'codigo')) {
            throw new Error('O arquivo não tem os campos de planejamento.');
        }
        return rows.slice(1).map((linha, indice) => {
            const item = { linhaArquivo: linha.linhaArquivo || indice + 2 };
            mapa.forEach((campo, idx) => {
                if (!campo) return;
                item[campo] = String(linha[idx] ?? '').trim();
            });
            return item;
        }).filter((item) => Object.entries(item).some(([campo, valor]) => campo !== 'linhaArquivo' && String(valor).trim()));
    }

    function textoCelulaXlsx(cell) {
        if (!cell) return '';
        const mostrado = cell.w != null ? String(cell.w).trim() : '';
        const valor = cell.v;
        if (typeof valor === 'number' && Number.isFinite(valor)) {
            const inteiro = Math.round(valor);
            const cientifico = /e[+-]?\d/i.test(mostrado);
            const seguro = Math.abs(valor - inteiro) < 1e-6 && Math.abs(inteiro) <= Number.MAX_SAFE_INTEGER;
            if (cientifico && seguro) return String(inteiro);
            if (mostrado) return mostrado;
            if (seguro) return String(inteiro);
            return String(valor);
        }
        if (mostrado) return mostrado;
        if (valor == null) return '';
        return String(valor).trim();
    }

    function linhasDaAba(sheet) {
        if (!sheet || !sheet['!ref']) return [];
        const range = XLSX.utils.decode_range(sheet['!ref']);
        const rows = [];
        for (let r = range.s.r; r <= range.e.r; r++) {
            const linha = [];
            let tem = false;
            for (let c = range.s.c; c <= range.e.c; c++) {
                const texto = textoCelulaXlsx(sheet[XLSX.utils.encode_cell({ r, c })]);
                if (texto) tem = true;
                linha.push(texto);
            }
            if (!tem) continue;
            linha.linhaArquivo = r + 1;
            rows.push(linha);
        }
        return rows;
    }

    function itensDaPlanilha(texto) {
        return itensDasLinhas(lerPlanilha(texto));
    }

    function nomesDaLista(data) {
        return (data.itens || []).map((item) => item.nome).filter(Boolean);
    }

    async function itensDoArquivo(arquivo) {
        const nome = String(arquivo.name || '').toLowerCase();
        if (nome.endsWith('.csv')) return itensDaPlanilha(await arquivo.text());
        if (typeof XLSX === 'undefined') throw new Error('Biblioteca de Excel não carregada. Recarregue a página.');
        const wb = XLSX.read(await arquivo.arrayBuffer(), { type: 'array' });
        const nomes = wb.SheetNames || [];
        let aba = nomes.find((item) => semAcentoCsv(item) === 'produtos') || '';
        if (!aba) {
            aba = nomes.find((item) => {
                if (semAcentoCsv(item) === 'cadastros') return false;
                const previa = linhasDaAba(wb.Sheets[item]);
                const cab = (previa[0] || []).map((coluna) => semAcentoCsv(coluna).replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim());
                return cab.includes('codigo');
            }) || '';
        }
        if (!aba) throw new Error('O arquivo não tem a página Produtos.');
        return itensDasLinhas(linhasDaAba(wb.Sheets[aba]));
    }

    const btnExportar = document.getElementById('btnExportar');
    const btnImportar = document.getElementById('btnImportar');
    const htmlExportar = btnExportar.innerHTML;
    const htmlImportar = btnImportar.innerHTML;
    let relatorioAtual = null;

    function painelPlanilha() {
        return {
            box: document.getElementById('importarRelatorio'),
            status: document.getElementById('importarStatus'),
            resumo: document.getElementById('importarResumo'),
            mudancasBox: document.getElementById('importarMudancasBox'),
            mudancas: document.getElementById('importarMudancas'),
            tituloMudancas: document.getElementById('importarTituloMudancas'),
            errosBox: document.getElementById('importarErrosBox'),
            erros: document.getElementById('importarErros'),
            tituloErros: document.getElementById('importarTituloErros'),
            avisosBox: document.getElementById('importarAvisosBox'),
            avisos: document.getElementById('importarAvisos'),
            tituloAvisos: document.getElementById('importarTituloAvisos'),
            fechar: document.getElementById('btnFecharRelatorio'),
            baixar: document.getElementById('btnBaixarRelatorio'),
        };
    }

    function escreverStatus(texto, tipo, girando) {
        const painel = painelPlanilha();
        painel.box.hidden = false;
        painel.status.className = 'importar-status ' + tipo;
        painel.status.textContent = '';
        if (girando) {
            const icone = document.createElement('i');
            icone.className = 'fa-solid fa-spinner sgc-giro';
            icone.setAttribute('aria-hidden', 'true');
            painel.status.appendChild(icone);
            painel.status.appendChild(document.createTextNode(' ' + texto));
        } else {
            painel.status.textContent = texto;
        }
        return painel;
    }

    function esconderDetalhes(painel) {
        painel.resumo.textContent = '';
        painel.resumo.hidden = true;
        painel.mudancasBox.hidden = true;
        painel.errosBox.hidden = true;
        painel.avisosBox.hidden = true;
        painel.mudancas.innerHTML = '';
        painel.erros.innerHTML = '';
        painel.avisos.innerHTML = '';
        painel.fechar.hidden = true;
        painel.baixar.hidden = true;
    }

    function mostrarAndamento(texto) {
        const painel = escreverStatus(texto, 'info', true);
        esconderDetalhes(painel);
        painel.box.scrollIntoView({ block: 'nearest' });
    }

    function mostrarFalhaPlanilha(texto) {
        const painel = escreverStatus(texto, 'erro', false);
        esconderDetalhes(painel);
        painel.fechar.hidden = false;
        relatorioAtual = null;
    }

    function linhasHtml(itens, colunas) {
        return itens.map((item) => '<tr>' + colunas.map((valor) => '<td>' + escaparHtml(valor(item)) + '</td>').join('') + '</tr>').join('');
    }

    function mostrarRelatorioImportacao(relatorio) {
        relatorioAtual = relatorio;
        const erros = relatorio.erros || [];
        const avisos = relatorio.avisos || [];
        const mudancas = [];
        (relatorio.mudancas || []).forEach((item) => {
            (item.campos || []).forEach((campo) => {
                mudancas.push({
                    codigo: item.codigo || '',
                    campo: campo.campo || '',
                    de: campo.de ? campo.de : '(vazio)',
                    para: campo.para ? campo.para : '(vazio)',
                });
            });
        });
        const alterou = (relatorio.atualizados || 0) > 0;
        const tipo = erros.length && !alterou ? 'erro' : erros.length ? 'aviso' : alterou ? 'ok' : 'aviso';
        const painel = escreverStatus(relatorio.message || 'Importação concluída.', tipo, false);
        esconderDetalhes(painel);
        painel.resumo.hidden = false;
        painel.resumo.textContent = 'O relatório fica nesta tela até você fechar. Dá para baixar uma cópia.';
        if (mudancas.length) {
            painel.tituloMudancas.textContent = 'O que mudou (' + (relatorio.atualizados || 0) + ' produto(s))';
            painel.mudancas.innerHTML = linhasHtml(mudancas, [
                (item) => item.codigo,
                (item) => item.campo,
                (item) => item.de,
                (item) => item.para,
            ]);
            painel.mudancasBox.hidden = false;
        }
        if (erros.length) {
            painel.tituloErros.textContent = 'Erros (' + erros.length + ')';
            painel.erros.innerHTML = linhasHtml(erros, [
                (item) => item.linha ? String(item.linha) : '',
                (item) => item.codigo || '',
                (item) => item.motivo || '',
            ]);
            painel.errosBox.hidden = false;
        }
        if (avisos.length) {
            painel.tituloAvisos.textContent = 'Avisos (' + avisos.length + ')';
            painel.avisos.innerHTML = linhasHtml(avisos, [
                (item) => item.linha ? String(item.linha) : '',
                (item) => item.codigo || '',
                (item) => item.motivo || '',
            ]);
            painel.avisosBox.hidden = false;
        }
        painel.fechar.hidden = false;
        painel.baixar.hidden = false;
        painel.box.scrollIntoView({ block: 'nearest' });
    }

    function mensagemDoRelatorio(relatorio) {
        const alterados = relatorio.atualizados || 0;
        const iguais = relatorio.semMudanca || 0;
        const falhas = (relatorio.erros || []).length;
        const partes = [];
        if (alterados) partes.push(alterados + (alterados === 1 ? ' alterado' : ' alterados'));
        if (iguais) partes.push(iguais + (iguais === 1 ? ' já estava igual' : ' já estavam iguais'));
        if (falhas) partes.push(falhas + ' com erro');
        if (!partes.length) partes.push('nenhum produto foi lido');
        return 'Concluído. ' + partes.join('. ') + '.';
    }

    function travarPlanilha(travado) {
        btnExportar.disabled = travado;
        btnImportar.disabled = travado;
        if (travado) {
            btnExportar.innerHTML = '<i class="fa-solid fa-spinner sgc-giro"></i> Aguardando...';
            btnImportar.innerHTML = '<i class="fa-solid fa-spinner sgc-giro"></i> Aguardando...';
        } else {
            btnExportar.innerHTML = htmlExportar;
            btnImportar.innerHTML = htmlImportar;
        }
    }

    function baixarRelatorioImportacao() {
        if (!relatorioAtual) return;
        if (typeof XLSX === 'undefined') {
            mostrarFalhaPlanilha('Biblioteca de Excel não carregada. Recarregue a página.');
            return;
        }
        const relatorio = relatorioAtual;
        const alteracoes = [['codigo', 'campo', 'antes', 'depois']];
        (relatorio.mudancas || []).forEach((item) => {
            (item.campos || []).forEach((campo) => {
                alteracoes.push([item.codigo || '', campo.campo || '', campo.de || '', campo.para || '']);
            });
        });
        const erros = [['linha', 'codigo', 'motivo']].concat((relatorio.erros || []).map((item) => [
            item.linha || '', item.codigo || '', item.motivo || '',
        ]));
        const avisos = [['linha', 'codigo', 'motivo']].concat((relatorio.avisos || []).map((item) => [
            item.linha || '', item.codigo || '', item.motivo || '',
        ]));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[relatorio.message || '']]), 'Resumo');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(alteracoes), 'Alteracoes');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(erros), 'Erros');
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(avisos), 'Avisos');
        XLSX.writeFile(wb, 'relatorio-importacao-produtos.xlsx');
    }

    document.getElementById('btnFecharRelatorio').addEventListener('click', () => {
        document.getElementById('importarRelatorio').hidden = true;
    });
    document.getElementById('btnBaixarRelatorio').addEventListener('click', baixarRelatorioImportacao);

    btnExportar.addEventListener('click', async () => {
        travarPlanilha(true);
        mostrarAndamento('Aguardando... buscando o cadastro para exportar. Não feche esta página.');
        try {
            if (typeof XLSX === 'undefined') throw new Error('Biblioteca de Excel não carregada. Recarregue a página.');
            const params = new URLSearchParams({ tipo: 'produtos', exportar: '1' });
            const codigo = filtroCodigo.value.trim();
            const descricao = filtroDescricao.value.trim();
            if (codigo) params.set('codigo', codigo);
            if (descricao) params.set('descricao', descricao);
            if (filtroCurva.value) params.set('curva', filtroCurva.value);
            if (filtroAtivo.value) params.set('ativo', filtroAtivo.value);
            const [res, resLinhas, resMarcas, resModelos] = await Promise.all([
                fetch('/api/shared/cadastros?' + params.toString()),
                fetch('/api/shared/cadastros?tipo=linhas'),
                fetch('/api/shared/cadastros?tipo=marcas'),
                fetch('/api/shared/cadastros?tipo=modelos'),
            ]);
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Erro ao exportar.');
            const produtos = data.produtos || [];
            if (!produtos.length) throw new Error('Nenhum produto para exportar.');
            mostrarAndamento('Aguardando... montando o arquivo de ' + produtos.length + ' produto(s).');
            const listas = await Promise.all([resLinhas, resMarcas, resModelos].map(async (resp) => {
                const corpo = await resp.json();
                if (!resp.ok) throw new Error(corpo.message || 'Erro ao carregar os cadastros.');
                return nomesDaLista(corpo);
            }));
            const [linhas, marcas, modelos] = listas;
            const altura = Math.max(linhas.length, marcas.length, modelos.length, 1);
            const paginaCadastros = [['Linha', 'Marca', 'Modelo']];
            for (let i = 0; i < altura; i++) paginaCadastros.push([linhas[i] || '', marcas[i] || '', modelos[i] || '']);
            const paginaProdutos = [COLUNAS_CSV.map(([titulo]) => titulo)];
            produtos.forEach((produto) => {
                paginaProdutos.push(COLUNAS_CSV.map(([, campo]) => produto[campo] ?? ''));
            });
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(paginaCadastros), 'Cadastros');
            XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(paginaProdutos), 'Produtos');
            XLSX.writeFile(wb, 'cadastro-produtos.xlsx');
            const painel = escreverStatus(produtos.length + ' produto(s) exportados. A primeira página lista os nomes padrão.', 'ok', false);
            esconderDetalhes(painel);
            painel.fechar.hidden = false;
            relatorioAtual = null;
        } catch (err) {
            mostrarFalhaPlanilha(err.message);
        } finally {
            travarPlanilha(false);
        }
    });

    btnImportar.addEventListener('click', () => {
        if (btnImportar.disabled) return;
        document.getElementById('arquivoPlanejamento').click();
    });

    function ultimasLinhas(itens) {
        const avisos = [];
        const ultimo = new Map();
        const semCodigo = [];
        itens.forEach((item) => {
            const codigo = String(item.codigo || '').trim();
            if (!codigo) {
                semCodigo.push(item);
                return;
            }
            const chave = codigo.toUpperCase();
            if (ultimo.has(chave)) {
                avisos.push({
                    codigo,
                    linha: item.linhaArquivo,
                    motivo: 'Linha ' + item.linhaArquivo + ': código repetido. Vale esta linha e a anterior foi ignorada.',
                });
            }
            ultimo.set(chave, item);
        });
        return { itens: semCodigo.concat(Array.from(ultimo.values())), avisos };
    }

    async function enviarLote(itens) {
        let ultimoErro = new Error('Erro ao importar.');
        for (let tentativa = 1; tentativa <= 2; tentativa++) {
            try {
                const res = await fetch('/api/shared/cadastros?tipo=produtos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ acao: 'importar-planejamento', itens }),
                });
                const texto = await res.text();
                let data = {};
                try { data = texto ? JSON.parse(texto) : {}; } catch (_) { data = {}; }
                const relatorio = Array.isArray(data.erros) || typeof data.atualizados === 'number' || typeof data.semMudanca === 'number';
                if (relatorio && res.status < 500) return data;
                ultimoErro = new Error(data.message || 'O servidor não concluiu este lote.');
                if (res.status < 500 || tentativa === 2) throw ultimoErro;
            } catch (err) {
                if (err instanceof Error) ultimoErro = err;
                const texto = String(ultimoErro.message || '');
                const tentarDeNovo = err instanceof TypeError || /Failed to fetch|NetworkError|Load failed|não concluiu/i.test(texto);
                if (!tentarDeNovo || tentativa === 2) throw ultimoErro;
            }
            await new Promise((resolve) => setTimeout(resolve, 800));
        }
        throw ultimoErro;
    }

    document.getElementById('arquivoPlanejamento').addEventListener('change', async (e) => {
        const input = e.target;
        const arquivo = input.files && input.files[0];
        input.value = '';
        if (!arquivo) return;
        travarPlanilha(true);
        mostrarAndamento('Aguardando... lendo o arquivo.');
        try {
            const lidos = await itensDoArquivo(arquivo);
            if (!lidos.length) throw new Error('Nenhuma linha para importar.');
            if (lidos.length > 8000) throw new Error('O arquivo tem mais de 8000 linhas. Divida a planilha.');
            const unico = ultimasLinhas(lidos);
            const itens = unico.itens;
            const total = itens.length;
            const lote = 300;
            const acumulado = {
                atualizados: 0,
                semMudanca: 0,
                erros: [],
                avisos: unico.avisos.slice(),
                mudancas: [],
            };
            for (let i = 0; i < itens.length; i += lote) {
                const parte = itens.slice(i, i + lote);
                const inicio = i + 1;
                const fim = i + parte.length;
                mostrarAndamento('Aguardando... gravando produtos ' + inicio + ' a ' + fim + ' de ' + total + '. Não feche esta página.');
                let data;
                try {
                    data = await enviarLote(parte);
                } catch (err) {
                    parte.forEach((item) => {
                        acumulado.erros.push({
                            codigo: String(item.codigo || '').trim(),
                            linha: item.linhaArquivo,
                            motivo: 'Linha ' + (item.linhaArquivo || '?') + ': não foi possível gravar (' + (err.message || 'falha') + '). Importe de novo. O que já estava igual não é regravado.',
                        });
                    });
                    continue;
                }
                const vazio = !(data.atualizados || 0) && !(data.semMudanca || 0) && !(data.erros || []).length && !(data.mudancas || []).length;
                if (vazio) {
                    if (!acumulado.atualizados && !acumulado.semMudanca && !acumulado.erros.length && !acumulado.mudancas.length) {
                        throw new Error(data.message || 'O arquivo não tem os campos de planejamento.');
                    }
                    break;
                }
                acumulado.atualizados += data.atualizados || 0;
                acumulado.semMudanca += data.semMudanca || 0;
                acumulado.erros.push(...(data.erros || []));
                acumulado.avisos.push(...(data.avisos || []));
                acumulado.mudancas.push(...(data.mudancas || []));
                mostrarAndamento('Aguardando... ' + fim + ' de ' + total + '. ' + acumulado.atualizados + ' alterado(s), ' + acumulado.erros.length + ' erro(s).');
            }
            acumulado.message = mensagemDoRelatorio(acumulado);
            mostrarRelatorioImportacao(acumulado);
            if (acumulado.atualizados > 0 && resultadosContainer.style.display !== 'none') buscarProdutos();
        } catch (err) {
            mostrarFalhaPlanilha(err.message);
        } finally {
            travarPlanilha(false);
        }
    });

    function mostrarMensagem(mensagem, tipo) {
        statusMessage.textContent = mensagem;
        statusMessage.className = `status-message ${tipo}`;
        statusMessage.style.display = 'block';

        if (tipo === 'success' || tipo === 'error') {
            setTimeout(() => {
                statusMessage.style.display = 'none';
            }, 5000);
        }
    }

    function normalizarNumeroCampo(valor) {
        const texto = String(valor || '').trim();
        if (!texto) return null;
        const numero = Number(texto.replace(',', '.'));
        return Number.isNaN(numero) ? null : numero;
    }
});
