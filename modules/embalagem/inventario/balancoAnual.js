document.addEventListener("DOMContentLoaded", async function () {
    const anoVivoTexto = document.getElementById("anoVivoTexto");
    const anoBalanco = document.getElementById("anoBalanco");
    const abrirBtn = document.getElementById("abrirBtn");
    const painelContagem = document.getElementById("painelContagem");
    const tituloAno = document.getElementById("tituloAno");
    const resumo = document.getElementById("resumo");
    const filtro = document.getElementById("filtro");
    const gradeBody = document.querySelector("#grade tbody");
    const arquivo = document.getElementById("arquivo");
    const statusMessage = document.getElementById("statusMessage");
    const painelAnalise = document.getElementById("painelAnalise");
    const analise = document.getElementById("analise");
    const subirBtn = document.getElementById("subirBtn");
    const relatorioBtn = document.getElementById("relatorioBtn");
    const painelComparacao = document.getElementById("painelComparacao");
    const resumoComparacao = document.getElementById("resumoComparacao");
    const filtroDif = document.getElementById("filtroDif");
    const contagemDif = document.getElementById("contagemDif");
    const corpoDif = document.querySelector("#tabelaDif tbody");
    const corpoViradas = document.querySelector("#tabelaViradas tbody");

    let anoVivo = null;
    let podeSubir = false;
    let balanco = null;
    let itens = [];
    let sujo = false;
    let comparativoAtual = null;
    const fotosConhecidas = new Map();
    const fotosUrl = new Map();
    const fotosLista = new Map();
    const fotosZoomUrl = new Map();
    let observadorFotos = null;
    let zoomAberto = null;
    let zoomGeracao = 0;

    function authHeaders() {
        const h = { "Content-Type": "application/json" };
        if (window.SGCPermissoes) Object.assign(h, window.SGCPermissoes.authHeaders());
        else {
            const nivel = localStorage.getItem("userLevel");
            const code = localStorage.getItem("userCode");
            if (nivel) h["x-user-level"] = nivel;
            if (code) h["x-user-code"] = code;
        }
        return h;
    }

    function usuario() {
        return localStorage.getItem("userName") || "SGC";
    }

    function esc(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[c]));
    }

    function numero(valor) {
        if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
        if (valor === null || valor === undefined) return null;
        let texto = String(valor).trim().replace(/\s/g, "");
        if (!texto) return null;
        const temVirgula = texto.includes(",");
        const pontos = (texto.match(/\./g) || []).length;
        if (temVirgula && pontos) texto = texto.replace(/\./g, "").replace(",", ".");
        else if (temVirgula) texto = texto.replace(",", ".");
        else if (/^\d{1,3}(\.\d{3})+$/.test(texto)) texto = texto.replace(/\./g, "");
        else if (pontos > 1) texto = texto.replace(/\./g, "");
        const n = Number(texto);
        return Number.isFinite(n) ? n : null;
    }

    function fmt(valor) {
        const n = numero(valor);
        if (n === null) return "";
        return n.toLocaleString("pt-BR");
    }

    function fmtQtd(valor) {
        if (valor === null || valor === undefined || valor === "") return "—";
        const n = Number(valor);
        if (!Number.isFinite(n)) return "—";
        return n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
    }

    function fmtMoeda(valor) {
        if (valor === null || valor === undefined || valor === "") return "—";
        const n = Number(valor);
        if (!Number.isFinite(n)) return "—";
        return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    }

    function fmtData(valor) {
        if (!valor) return "—";
        const d = new Date(valor);
        if (Number.isNaN(d.getTime())) return "—";
        return d.toLocaleString("pt-BR");
    }

    function mostrar(texto, tipo) {
        statusMessage.style.display = "block";
        statusMessage.className = "status-message " + (tipo || "info");
        statusMessage.textContent = texto;
    }

    async function api(method, body, extra) {
        const qs = extra ? "&" + new URLSearchParams(extra).toString() : "";
        const response = await fetch("/api/embalagem/inventarioCiclico?rota=balanco" + qs, {
            method,
            headers: authHeaders(),
            body: body ? JSON.stringify(body) : undefined
        });
        const texto = await response.text();
        let data = {};
        if (texto) {
            try { data = JSON.parse(texto); } catch (_) { data = {}; }
        }
        if (!response.ok) {
            let message = data.message;
            if (!message && (response.status === 502 || response.status === 503 || response.status === 504)) {
                message = "O servidor demorou demais e interrompeu o balanço. Recarregue a página (F5) e tente de novo.";
            }
            const err = new Error(message || "Erro no balanço.");
            err.data = data;
            throw err;
        }
        return data;
    }

    async function baixarFoto(codigo, id) {
        const q = new URLSearchParams({ rota: "balanco", acao: "foto", codigo });
        if (id) q.set("id", String(id));
        const headers = authHeaders();
        delete headers["Content-Type"];
        const res = await fetch("/api/embalagem/inventarioCiclico?" + q.toString(), { headers });
        if (!res.ok) throw new Error("Produto sem foto.");
        return res.blob();
    }

    async function listarFotosBalanco(codigo) {
        const chave = String(codigo || "").trim().toUpperCase();
        if (!chave) return [];
        if (fotosLista.has(chave)) return fotosLista.get(chave);
        const q = new URLSearchParams({ rota: "balanco", acao: "fotos", codigo: chave });
        const headers = authHeaders();
        delete headers["Content-Type"];
        const res = await fetch("/api/embalagem/inventarioCiclico?" + q.toString(), { headers });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Produto sem foto.");
        const fotos = data.fotos || [];
        fotosLista.set(chave, fotos);
        return fotos;
    }

    async function consultarFotos(codigos) {
        const faltam = [...new Set(codigos.map((codigo) => String(codigo || "").trim().toUpperCase()).filter((codigo) => codigo && !fotosConhecidas.has(codigo)))];
        for (let i = 0; i < faltam.length; i += 400) {
            const fatia = faltam.slice(i, i + 400);
            const data = await api("POST", { acao: "quaisFotos", codigos: fatia });
            const tem = new Set((data.codigos || []).map((codigo) => String(codigo).trim().toUpperCase()));
            fatia.forEach((codigo) => fotosConhecidas.set(codigo, tem.has(codigo)));
        }
    }

    function htmlFoto(codigo) {
        const chave = String(codigo || "").trim().toUpperCase();
        if (!chave || !fotosConhecidas.get(chave)) return '<td class="bal-foto">—</td>';
        return `<td class="bal-foto"><button type="button" class="bal-foto-btn" data-foto="${esc(chave)}" aria-label="Ver foto de ${esc(chave)}"><img alt="" /></button></td>`;
    }

    function observarFotos() {
        if (observadorFotos) observadorFotos.disconnect();
        observadorFotos = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                observadorFotos.unobserve(entry.target);
                carregarThumb(entry.target);
            });
        }, { rootMargin: "300px" });
        gradeBody.querySelectorAll(".bal-foto-btn").forEach((btn) => {
            const codigo = btn.getAttribute("data-foto");
            if (fotosUrl.has(codigo)) btn.querySelector("img").src = fotosUrl.get(codigo);
            else observadorFotos.observe(btn);
        });
    }

    async function carregarThumb(btn) {
        const codigo = btn.getAttribute("data-foto");
        if (!codigo) return;
        const img = btn.querySelector("img");
        if (fotosUrl.has(codigo)) {
            if (img) img.src = fotosUrl.get(codigo);
            return;
        }
        if (btn.dataset.carregando === "1") return;
        btn.dataset.carregando = "1";
        try {
            const blob = await baixarFoto(codigo);
            const url = URL.createObjectURL(blob);
            fotosUrl.set(codigo, url);
            const atual = btn.isConnected ? btn.querySelector("img") : null;
            if (atual) atual.src = url;
        } catch (_) {
            fotosConhecidas.set(codigo, false);
            if (btn.isConnected) btn.replaceWith(document.createTextNode("—"));
        } finally {
            btn.dataset.carregando = "0";
        }
    }

    function textoZoom(z) {
        const base = z.descricao ? `${z.codigo} — ${z.descricao}` : z.codigo;
        if (z.fotos.length < 2) return base;
        return `${base} (${z.indice + 1} de ${z.fotos.length})`;
    }

    function fecharZoom() {
        zoomAberto = null;
        zoomGeracao += 1;
        document.getElementById("fotoZoom").hidden = true;
    }

    async function pintarZoom() {
        const z = zoomAberto;
        if (!z) return;
        const geracao = ++zoomGeracao;
        const foto = z.fotos[z.indice];
        const varias = z.fotos.length > 1;
        document.getElementById("fotoZoomAnt").hidden = !varias;
        document.getElementById("fotoZoomProx").hidden = !varias;
        const chave = foto && foto.id ? z.codigo + "#" + foto.id : "";
        let url = chave ? fotosZoomUrl.get(chave) : fotosUrl.get(z.codigo);
        if (!url && z.indice === 0) url = fotosUrl.get(z.codigo);
        if (!url && foto) {
            document.getElementById("fotoZoomTexto").textContent = "Carregando foto...";
            try {
                const blob = await baixarFoto(z.codigo, foto.id);
                if (geracao !== zoomGeracao || zoomAberto !== z) return;
                url = URL.createObjectURL(blob);
                if (chave) fotosZoomUrl.set(chave, url);
                if (z.indice === 0) fotosUrl.set(z.codigo, url);
            } catch (_) {
                if (geracao !== zoomGeracao) return;
                document.getElementById("fotoZoomTexto").textContent = "Não foi possível abrir esta foto.";
                return;
            }
        }
        if (geracao !== zoomGeracao || !url) return;
        document.getElementById("fotoZoomImg").src = url;
        document.getElementById("fotoZoomTexto").textContent = textoZoom(z);
    }

    async function abrirZoom(codigo, descricao) {
        let fotos = [];
        try {
            fotos = await listarFotosBalanco(codigo);
        } catch (_) {
            fotos = [];
        }
        if (!fotos.length) {
            if (!fotosUrl.has(codigo)) return;
            fotos = [{ id: null }];
        }
        zoomAberto = { codigo, descricao, fotos, indice: 0 };
        document.getElementById("fotoZoom").hidden = false;
        await pintarZoom();
    }

    function mudarZoom(delta) {
        if (!zoomAberto || zoomAberto.fotos.length < 2) return;
        const n = zoomAberto.fotos.length;
        zoomAberto.indice = (zoomAberto.indice + delta + n) % n;
        pintarZoom();
    }

    async function atualizarFotoDaLinha(tr) {
        const codigo = tr.querySelector('[data-campo="codigo"]').value.trim().toUpperCase();
        const idx = Number(tr.dataset.idx);
        if (itens[idx]) itens[idx].codigo = codigo;
        try {
            if (codigo) await consultarFotos([codigo]);
        } catch (err) {
            mostrar(err.message, "error");
        }
        if (itens[idx]) itens[idx].temFoto = !!fotosConhecidas.get(codigo);
        const celula = tr.querySelector(".bal-foto");
        if (!celula) return;
        celula.outerHTML = htmlFoto(codigo);
        const btn = tr.querySelector(".bal-foto-btn");
        if (btn) carregarThumb(btn);
    }

    function linhaVazia() {
        return { codigo: "", descricao: "", armazem: "", endereco: "", quantidade: "", saldoRef: null, idLote: null, marcar: false };
    }

    function chaveLinha(item) {
        const qtd = numero(item.quantidade);
        return [item.codigo, item.armazem, item.endereco, qtd === null ? "" : String(qtd)]
            .map((parte) => String(parte || "").trim().toUpperCase())
            .join("\u0001");
    }

    function restaurarMarcas(anteriores, novas) {
        const porLote = new Map();
        anteriores.forEach((item) => {
            if (item.idLote) porLote.set(Number(item.idLote), item.marcar === true);
        });
        const usadas = new Set();
        novas.forEach((linha) => {
            if (linha.idLote && porLote.has(linha.idLote)) {
                linha.marcar = porLote.get(linha.idLote);
                usadas.add(linha.idLote);
            }
        });
        const filas = new Map();
        anteriores.forEach((item) => {
            if (item.idLote && usadas.has(Number(item.idLote))) return;
            const fila = filas.get(chaveLinha(item)) || [];
            fila.push(item.marcar === true);
            filas.set(chaveLinha(item), fila);
        });
        novas.forEach((linha) => {
            if (linha.idLote && usadas.has(linha.idLote)) return;
            const fila = filas.get(chaveLinha(linha));
            if (fila && fila.length) linha.marcar = fila.shift();
        });
    }

    function aplicarBalanco(novo) {
        const mesmo = balanco && novo && Number(balanco.ID) === Number(novo.ID);
        const anteriores = mesmo ? itens.slice() : [];
        balanco = novo;
        itens = (novo.itens || []).map((item) => {
            const codigo = String(item.CODIGO || "").trim().toUpperCase();
            const temFoto = Number(item.TEM_FOTO) === 1;
            if (codigo) fotosConhecidas.set(codigo, temFoto);
            return {
                codigo,
                descricao: item.DESCRICAO || "",
                armazem: item.ARMAZEM || "",
                endereco: item.ENDERECO || "",
                quantidade: item.QUANTIDADE === null || item.QUANTIDADE === undefined ? "" : fmt(item.QUANTIDADE),
                saldoRef: item.SALDO_REF === null || item.SALDO_REF === undefined ? null : Number(item.SALDO_REF),
                idLote: item.ID_LOTE ? Number(item.ID_LOTE) : null,
                temFoto,
                marcar: false
            };
        });
        if (anteriores.length) restaurarMarcas(anteriores, itens);
        sujo = false;
        painelContagem.style.display = "block";
        tituloAno.textContent = "Contagem de " + novo.ANO;
        anoBalanco.value = novo.ANO;
        subirBtn.style.display = podeSubir ? "" : "none";
        render();
    }

    function lerGrade() {
        gradeBody.querySelectorAll("tr").forEach((tr) => {
            const idx = Number(tr.dataset.idx);
            if (!itens[idx]) return;
            const campo = (nome) => tr.querySelector(`[data-campo="${nome}"]`);
            if (!campo("codigo")) return;
            const antes = [itens[idx].codigo, itens[idx].armazem, itens[idx].endereco, itens[idx].quantidade].join("\u0001");
            itens[idx].codigo = campo("codigo").value.trim().toUpperCase();
            itens[idx].armazem = campo("armazem").value.trim();
            itens[idx].endereco = campo("endereco").value.trim();
            itens[idx].quantidade = campo("quantidade").value.trim();
            const marca = campo("marcar");
            itens[idx].marcar = !!(marca && marca.checked && numero(itens[idx].quantidade) > 0);
            const depois = [itens[idx].codigo, itens[idx].armazem, itens[idx].endereco, itens[idx].quantidade].join("\u0001");
            if (antes !== depois) sujo = true;
        });
    }

    function linhasVisiveis() {
        const termo = filtro.value.trim().toUpperCase();
        const lista = [];
        itens.forEach((item, idx) => {
            const texto = [item.codigo, item.descricao, item.endereco, item.armazem].join(" ").toUpperCase();
            if (termo && !texto.includes(termo)) return;
            lista.push({ item, idx });
        });
        return lista;
    }

    function atualizarBotaoEtiquetas() {
        const botao = document.getElementById("etiquetasBtn");
        if (!botao) return;
        const n = itens.filter((item) => item.marcar && numero(item.quantidade) > 0).length;
        botao.innerHTML = `<i class="fa-solid fa-print"></i> Etiquetas${n ? " (" + n.toLocaleString("pt-BR") + ")" : ""}`;
    }

    function sincronizarMarcarTodas() {
        const caixa = document.getElementById("marcarTodas");
        if (!caixa) return;
        const marcaveis = linhasVisiveis().filter(({ item }) => numero(item.quantidade) > 0);
        const marcadas = marcaveis.filter(({ item }) => item.marcar).length;
        caixa.checked = marcaveis.length > 0 && marcadas === marcaveis.length;
        caixa.indeterminate = marcadas > 0 && marcadas < marcaveis.length;
        caixa.disabled = marcaveis.length === 0;
    }

    function chaveEndereco(item) {
        return [item.codigo, item.armazem, item.endereco]
            .map((parte) => String(parte || "").trim().toUpperCase())
            .join("\u0001");
    }

    function diferencasDaGrade() {
        const grupos = new Map();
        itens.forEach((item, idx) => {
            if (!item.codigo) return;
            const id = chaveEndereco(item);
            const grupo = grupos.get(id) || [];
            grupo.push(idx);
            grupos.set(id, grupo);
        });
        const porLinha = new Map();
        for (const grupo of grupos.values()) {
            const saldo = itens[grupo[0]].saldoRef;
            let soma = 0;
            let completa = saldo !== null;
            for (const idx of grupo) {
                const parte = numero(itens[idx].quantidade);
                if (parte === null || itens[idx].saldoRef === null) completa = false;
                else soma += parte;
            }
            const textoGrupo = completa ? fmt(soma - saldo) : "";
            grupo.forEach((idx, ordem) => {
                if (grupo.length < 2) {
                    const qtd = numero(itens[idx].quantidade);
                    porLinha.set(idx, {
                        texto: completa && qtd !== null ? fmt(qtd - itens[idx].saldoRef) : "",
                        titulo: ""
                    });
                    return;
                }
                porLinha.set(idx, ordem === 0
                    ? { texto: textoGrupo, titulo: "Soma das entradas deste endereço menos o saldo atual." }
                    : { texto: "—", titulo: "A diferença deste endereço está na primeira linha, somando as entradas." });
            });
        }
        return porLinha;
    }

    function render() {
        const diferencas = diferencasDaGrade();
        const html = linhasVisiveis().map(({ item, idx }) => {
            const qtd = numero(item.quantidade);
            const podeMarcar = qtd !== null && qtd > 0;
            const dif = diferencas.get(idx) || { texto: "", titulo: "" };
            return `<tr data-idx="${idx}">
                <td class="marcar"><input type="checkbox" data-campo="marcar" ${item.marcar && podeMarcar ? "checked" : ""} ${podeMarcar ? "" : "disabled"} aria-label="Marcar etiqueta desta linha" /></td>
                ${htmlFoto(item.codigo)}
                <td><input data-campo="codigo" value="${esc(item.codigo)}" style="width: 110px;" /></td>
                <td>${esc(item.descricao)}</td>
                <td><input data-campo="armazem" value="${esc(item.armazem)}" style="width: 80px;" /></td>
                <td><input data-campo="endereco" value="${esc(item.endereco)}" style="width: 140px;" /></td>
                <td><input data-campo="quantidade" value="${esc(item.quantidade === "" ? "" : fmt(item.quantidade))}" style="width: 110px;" /></td>
                <td>${item.saldoRef === null ? "—" : fmt(item.saldoRef)}</td>
                <td${dif.titulo ? ` title="${esc(dif.titulo)}"` : ""}>${dif.texto}</td>
                <td style="white-space: nowrap;">
                    <button type="button" data-acao="etiqueta" class="btn-reimprimir" title="${item.idLote ? "Imprimir só esta etiqueta " + item.idLote : "Salve a contagem para gerar o ID"}">
                        <i class="fa-solid fa-print"></i>
                    </button>
                    ${item.idLote ? `<span title="ID do lote">#${esc(item.idLote)}</span>` : ""}
                    <button type="button" data-acao="excluir" class="btn-secundario">Excluir</button>
                </td>
            </tr>`;
        }).join("");
        gradeBody.innerHTML = html || `<tr><td colspan="10">Nenhuma linha na contagem.</td></tr>`;
        sincronizarMarcarTodas();
        atualizarBotaoEtiquetas();
        observarFotos();
        atualizarResumo();
    }

    function montarEtiqueta(item) {
        if (!item) return null;
        const qtd = numero(item.quantidade);
        if (!item.codigo || qtd === null || qtd <= 0) return null;
        const quantidade = Number.isInteger(qtd)
            ? String(qtd)
            : qtd.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
        return {
            codigo: item.codigo,
            descricao: item.descricao || "",
            quantidade,
            endereco: item.endereco || "",
            armazem: item.armazem || "",
            usuario: localStorage.getItem("userName") || "WEB",
            dataHora: new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }),
            idMovimento: item.idLote,
            tipoMovimento: "ENTRADA",
            ano: balanco ? balanco.ANO : "",
            layout: "inventario",
            titulo: "INVENTÁRIO 26/27"
        };
    }

    function imprimirEtiquetas(lista) {
        const origem = lista || [];
        if (!origem.length) {
            mostrar("Marque as linhas da tabela. O quadro do cabeçalho marca as linhas que estão aparecendo.", "error");
            return;
        }
        if (sujo) {
            mostrar("Salve a contagem antes de imprimir. O ID da etiqueta nasce ao salvar.", "error");
            return;
        }
        const pedidas = origem.filter((item) => item && item.codigo && numero(item.quantidade) > 0);
        const semId = pedidas.filter((item) => !item.idLote);
        const dados = pedidas.filter((item) => item.idLote).map(montarEtiqueta).filter(Boolean);
        if (!dados.length) {
            mostrar(semId.length
                ? "Salve a contagem para gerar o ID. Código fora do cadastro ou quantidade zero não gera etiqueta."
                : "Informe o código e uma quantidade maior que zero para imprimir a etiqueta.", "error");
            return;
        }
        if (semId.length) {
            mostrar(semId.length.toLocaleString("pt-BR") + " linhas ficaram sem ID e não entram na impressão.", "info");
        }
        if (typeof window.selecionarEImprimirEtiqueta !== "function") {
            mostrar("A impressão de etiqueta não carregou. Atualize a página.", "error");
            return;
        }
        window.selecionarEImprimirEtiqueta(dados.length === 1 ? dados[0] : dados);
    }

    function atualizarResumo() {
        const positivas = itens.filter((item) => numero(item.quantidade) > 0);
        const total = positivas.reduce((s, item) => s + numero(item.quantidade), 0);
        resumo.innerHTML = `<p>Ano do saldo novo: <strong>${esc(balanco ? balanco.ANO : "")}</strong></p>
            <p>${itens.length.toLocaleString("pt-BR")} linhas, ${positivas.length.toLocaleString("pt-BR")} com quantidade, total ${fmt(total)}.</p>
            <p>${sujo
                ? "Há alteração ainda não salva. Salve para gerar ou atualizar o ID da etiqueta."
                : "Contagem salva. O saldo de " + esc(anoVivo) + " não mudou." + (positivas.length ? " O lote de " + esc(balanco ? balanco.ANO : "") + " já tem ID." : "")}</p>
            <p>Salvar grava as ${itens.length.toLocaleString("pt-BR")} linhas desta tela. Se esse número estiver menor do que a contagem já feita, não salve: recarregue a página.</p>
            <p>${podeSubir ? "Seu cargo pode virar o ano." : "A virada do ano fica só com o administrador."}</p>`;
    }

    function payloadItens() {
        return itens
            .filter((item) => item.codigo || item.endereco || item.quantidade !== "")
            .map((item) => ({
                codigo: item.codigo,
                armazem: item.armazem,
                endereco: item.endereco,
                quantidade: numero(item.quantidade),
                idLote: item.idLote || null
            }));
    }

    function mostrarAnalise(data, titulo) {
        painelAnalise.style.display = "block";
        const erros = data.erros || [];
        const fora = data.fora || [];
        const errosHtml = erros.length
            ? `<ul>${erros.slice(0, 40).map((e) => `<li>${esc(e.mensagem)}</li>`).join("")}</ul>`
            : "<p>Nenhuma pendência de código ou quantidade.</p>";
        const foraHtml = fora.length
            ? `<p><strong>${fora.length.toLocaleString("pt-BR")}</strong> endereços com saldo no ano ${esc(data.anoVivo)} não entraram na contagem. Eles não passam para ${esc(data.anoBalanco)}.</p>
               <ul>${fora.slice(0, 30).map((f) => `<li>${esc(f.codigo)} · arm ${esc(f.armazem || "—")} · ${esc(f.endereco || "—")} · saldo ${fmt(f.saldo)}</li>`).join("")}</ul>`
            : "<p>Todo endereço com saldo do ano vivo está na contagem.</p>";
        const extra = data.lotes !== undefined
            ? `<p>A virada publica <strong>${Number(data.lotes).toLocaleString("pt-BR")}</strong> lotes no ano novo, total ${fmt(data.totalContado)}. O saldo do ano vivo só muda nessa hora.</p>`
            : "";
        analise.innerHTML = `<p><strong>${esc(titulo)}</strong></p>${extra}${errosHtml}${foraHtml}`;
    }

    function renderLinhasDif() {
        const data = comparativoAtual;
        if (!data) {
            corpoDif.innerHTML = "";
            contagemDif.textContent = "";
            return;
        }
        const termo = filtroDif.value.trim().toUpperCase();
        const linhas = (data.linhas || []).filter((linha) => {
            if (!termo) return true;
            return (linha.codigo + " " + (linha.descricao || "")).toUpperCase().includes(termo);
        });
        corpoDif.innerHTML = linhas.map((linha) => `<tr>
            <td>${esc(linha.codigo)}</td>
            <td>${esc(linha.descricao || "")}</td>
            <td>${fmtQtd(linha.qtdAntiga)}</td>
            <td>${fmtQtd(linha.qtdNova)}</td>
            <td>${fmtQtd(linha.qtdDiferenca)}</td>
            <td>${linha.custoUnit ? fmtMoeda(linha.custoUnit) : "—"}</td>
            <td>${fmtMoeda(linha.vlAntigo)}</td>
            <td>${fmtMoeda(linha.vlNovo)}</td>
            <td>${fmtMoeda(linha.vlDiferenca)}</td>
        </tr>`).join("") || `<tr><td colspan="9">Nenhum código neste filtro.</td></tr>`;
        contagemDif.textContent = linhas.length.toLocaleString("pt-BR") + " códigos nesta tabela.";
    }

    function mostrarComparacao(data) {
        comparativoAtual = data;
        painelComparacao.style.display = "block";
        const t = data.totais || {};
        const previa = !!data.previa;
        const titulo = previa ? "Prévia — ainda não gravada" : "Gravado na virada";
        const quando = previa
            ? "Estes números são calculados agora. O saldo do ano vivo não mudou e a virada ainda não foi gravada."
            : "Diferença gravada em " + fmtData(data.dtSubida) + " por " + (data.usuarioSubida || "—") + ".";
        resumoComparacao.innerHTML = `<p><strong>${esc(titulo)}</strong>. ${esc(quando)}</p>
            <p>Estoque de <strong>${esc(data.anoVivo ?? "—")}</strong> comparado com a contagem de <strong>${esc(data.anoBalanco ?? "—")}</strong>.
               Abertura: ${esc(fmtData(data.dtAbertura))}. Virada: ${esc(fmtData(data.dtSubida))}.</p>
            <p>Diferença = quantidade contada − estoque atual. Valor positivo: a contagem ficou maior.
               O valor usa o custo da última nota${previa ? ", nesta prévia" : ", congelado na virada"}.</p>
            <table>
                <thead><tr><th></th><th>Estoque atual</th><th>Contagem</th><th>Diferença</th></tr></thead>
                <tbody>
                    <tr><th>Quantidade</th><td>${fmtQtd(t.qtdAntiga)}</td><td>${fmtQtd(t.qtdNova)}</td><td>${fmtQtd(t.qtdDiferenca)}</td></tr>
                    <tr><th>Valor</th><td>${fmtMoeda(t.vlAntigo)}</td><td>${fmtMoeda(t.vlNovo)}</td><td>${fmtMoeda(t.vlDiferenca)}</td></tr>
                </tbody>
            </table>
            <p>${Number(t.codigos || 0).toLocaleString("pt-BR")} códigos.
               ${Number(t.semCusto || 0).toLocaleString("pt-BR")} sem custo de nota, com valor zero.</p>`;
        filtroDif.value = "";
        renderLinhasDif();
        painelComparacao.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    function textoVirada(comp) {
        const t = comp.totais || {};
        return [
            "Virar o estoque de " + comp.anoVivo + " para " + comp.anoBalanco + "?",
            "O armazém precisa estar parado. O ano " + comp.anoVivo + " não será apagado.",
            "",
            "Quantidade atual: " + fmtQtd(t.qtdAntiga),
            "Quantidade contada: " + fmtQtd(t.qtdNova),
            "Diferença (contado − atual): " + fmtQtd(t.qtdDiferenca),
            "Valor atual: " + fmtMoeda(t.vlAntigo),
            "Valor contado: " + fmtMoeda(t.vlNovo),
            "Diferença de valor: " + fmtMoeda(t.vlDiferenca),
            Number(t.semCusto) ? Number(t.semCusto).toLocaleString("pt-BR") + " códigos sem custo de nota ficam com valor zero." : "",
            "",
            "A prévia ainda não está gravada. A virada usa os lotes já reservados e liga o ano."
        ].filter((linha) => linha !== "").join("\n");
    }

    function renderViradas(lista) {
        if (!lista.length) {
            corpoViradas.innerHTML = `<tr><td colspan="7">Nenhuma virada gravada.</td></tr>`;
            return;
        }
        corpoViradas.innerHTML = lista.map((item) => `<tr>
            <td>${esc(item.ano)}</td>
            <td>${esc(item.anoOrigem ?? "—")}</td>
            <td>${esc(fmtData(item.dtSubida))}</td>
            <td>${esc(item.usuarioSubida || "")}</td>
            <td>${fmtQtd(item.qtdDiferenca)}</td>
            <td>${fmtMoeda(item.vlDiferenca)}</td>
            <td><button type="button" class="btn-secundario" data-virada="${esc(item.id)}">Abrir</button></td>
        </tr>`).join("");
    }

    async function carregar() {
        const data = await api("GET");
        anoVivo = data.anoVivo;
        podeSubir = !!data.podeSubir;
        anoVivoTexto.textContent = "Ano vivo do estoque: " + anoVivo + ".";
        if (!anoBalanco.value) anoBalanco.value = Number(anoVivo) + 1;
        renderViradas(data.viradas || []);
        if (data.balanco) aplicarBalanco(data.balanco);
    }

    async function relatorio() {
        if (!balanco) return;
        lerGrade();
        relatorioBtn.disabled = true;
        try {
            if (!(await salvar())) return;
            mostrar("Montando o comparativo. O estoque não será alterado.", "info");
            const data = await api("POST", { acao: "comparar", id: balanco.ID, usuario: usuario() });
            mostrarComparacao(data);
            mostrar("Prévia pronta. Nada foi gravado no estoque nem na virada.", "success");
        } catch (err) {
            mostrar(err.message, "error");
        } finally {
            relatorioBtn.disabled = false;
        }
    }

    async function verVirada(id) {
        mostrar("Carregando a virada gravada...", "info");
        const data = await api("GET", null, { acao: "diferenca", id: String(id) });
        mostrarComparacao(data);
        if (data.gravado) mostrar("Comparativo gravado na virada. Estes números não mudam.", "success");
        else mostrar("Esta virada não tem o comparativo salvo.", "info");
    }

    function exportarDif() {
        if (!comparativoAtual || !window.XLSX) return;
        const data = comparativoAtual;
        const t = data.totais || {};
        const resumoFolha = [
            ["Situação", data.previa ? "Prévia" : "Gravado"],
            ["Ano do estoque atual", data.anoVivo],
            ["Ano da contagem", data.anoBalanco],
            ["Abertura", fmtData(data.dtAbertura)],
            ["Virada", fmtData(data.dtSubida)],
            ["Usuário da abertura", data.usuarioAbertura || ""],
            ["Usuário da virada", data.usuarioSubida || ""],
            ["Quantidade atual", t.qtdAntiga],
            ["Quantidade contada", t.qtdNova],
            ["Diferença de quantidade", t.qtdDiferenca],
            ["Valor atual", t.vlAntigo],
            ["Valor contado", t.vlNovo],
            ["Diferença de valor", t.vlDiferenca],
            ["Códigos", t.codigos],
            ["Códigos sem custo", t.semCusto],
            ["Regra", "Diferença = contado - estoque atual. Valor = quantidade x custo da última nota."]
        ];
        const linhas = (data.linhas || []).map((linha) => ({
            CODIGO: linha.codigo,
            DESCRICAO: linha.descricao,
            QTD_ATUAL: linha.qtdAntiga,
            QTD_CONTADA: linha.qtdNova,
            QTD_DIFERENCA: linha.qtdDiferenca,
            CUSTO_UNIT: linha.custoUnit,
            VL_ATUAL: linha.vlAntigo,
            VL_CONTADO: linha.vlNovo,
            VL_DIFERENCA: linha.vlDiferenca
        }));
        const livro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(livro, XLSX.utils.aoa_to_sheet(resumoFolha), "Resumo");
        XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet(linhas), "Codigos");
        XLSX.writeFile(livro, "diferenca-balanco-" + (data.anoBalanco || "comparativo") + ".xlsx");
    }

    async function abrir() {
        const ano = Number(anoBalanco.value);
        mostrar("Abrindo balanço...", "info");
        abrirBtn.disabled = true;
        try {
            const data = await api("POST", { acao: "abrir", ano, usuario: usuario() });
            aplicarBalanco(data.balanco);
            mostrar("Balanço de " + data.balanco.ANO + " aberto. O estoque não foi alterado.", "success");
        } catch (err) {
            mostrar(err.message, "error");
        } finally {
            abrirBtn.disabled = false;
        }
    }

    let salvando = false;

    function textoExclusao(data) {
        const total = Number(data.totalExclusoes || (data.exclusoes || []).length);
        const linhas = (data.exclusoes || []).map((linha) =>
            "#" + linha.idLote + "  " + linha.codigo + "  " + (linha.endereco || "—") + "  qtd " + fmtQtd(linha.quantidade)
        );
        const resto = total > linhas.length
            ? "\n… e mais " + (total - linhas.length).toLocaleString("pt-BR")
            : "";
        return total.toLocaleString("pt-BR") + " linhas com etiqueta não estão nesta tela.\n\n"
            + "Se você confirmar, elas saem do balanço. A etiqueta deixa de valer na lista, mas a linha fica em Recuperar até a virada do ano.\n\n"
            + linhas.join("\n")
            + resto
            + "\n\nConfirma tirar essas linhas? Cancele se a intenção era só importar, ou se esta aba foi aberta antes do último salvamento.";
    }

    async function salvar() {
        if (!balanco || salvando) return false;
        salvando = true;
        let confirmarExclusao = false;
        try {
            lerGrade();
            mostrar("Salvando contagem...", "info");
            for (;;) {
                try {
                    const data = await api("POST", {
                        acao: "salvar",
                        id: balanco.ID,
                        versao: Number(balanco.VERSAO),
                        usuario: usuario(),
                        confirmarExclusao,
                        itens: payloadItens()
                    });
                    aplicarBalanco(data.balanco);
                    const reservados = (data.balanco.itens || []).filter((item) => item.ID_LOTE).length;
                    const semLote = (data.balanco.itens || []).filter((item) => Number(item.QUANTIDADE) > 0 && !item.ID_LOTE).length;
                    const avisoSem = semLote ? " " + semLote.toLocaleString("pt-BR") + " linhas com quantidade ficaram sem ID." : "";
                    mostrar(
                        "Contagem salva. " + reservados.toLocaleString("pt-BR") + " lotes de " + data.balanco.ANO +
                        " já têm ID. O saldo de " + anoVivo + " não mudou." + avisoSem,
                        semLote ? "info" : "success"
                    );
                    return true;
                } catch (err) {
                    if (err.data && err.data.precisaRecarregar) {
                        mostrar(err.message, "error");
                        return false;
                    }
                    if (err.data && err.data.precisaConfirmar && !confirmarExclusao) {
                        if (!window.confirm(textoExclusao(err.data))) {
                            mostrar("Salvamento cancelado. Nenhuma linha saiu do balanço.", "info");
                            return false;
                        }
                        confirmarExclusao = true;
                        mostrar("Salvando contagem...", "info");
                        continue;
                    }
                    mostrar(err.message, "error");
                    return false;
                }
            }
        } finally {
            salvando = false;
        }
    }

    async function revisar(acao) {
        try {
            if (!(await salvar())) return;
            mostrar(acao === "simular" ? "Simulando..." : "Revisando...", "info");
            const data = await api("POST", { acao, id: balanco.ID, usuario: usuario() });
            mostrarAnalise(data, acao === "simular" ? "Simulação" : "Revisão");
            if ((data.erros || []).length) mostrar("A contagem ainda tem pendência.", "error");
            else mostrar(acao === "simular" ? "Simulação concluída. O saldo do ano vivo não mudou." : "Revisão concluída.", "success");
        } catch (err) {
            mostrar(err.message, "error");
        }
    }

    async function subir() {
        if (!podeSubir || !balanco) return;
        lerGrade();
        const ano = balanco.ANO;
        subirBtn.disabled = true;
        try {
            if (!(await salvar())) return;
            mostrar("Montando o comparativo antes da virada. O saldo do ano vivo ainda não muda.", "info");
            const comp = await api("POST", { acao: "comparar", id: balanco.ID, usuario: usuario() });
            mostrarComparacao(comp);
            if (!window.confirm(textoVirada(comp))) {
                mostrar("Virada cancelada. O saldo do ano vivo não mudou. O comparativo acima é só uma prévia.", "info");
                return;
            }
            mostrar("Lançando o saldo...", "info");
            let data;
            try {
                data = await api("POST", { acao: "subir", id: balanco.ID, usuario: usuario(), confirmarFora: false });
            } catch (err) {
                if (!(err.data && err.data.precisaConfirmar)) throw err;
                const qtd = (err.data.fora || []).length;
                const segue = window.confirm(
                    qtd.toLocaleString("pt-BR") +
                    " endereços com saldo não foram contados. Eles não entram em " + ano + ". Confirmar mesmo assim?"
                );
                if (!segue) {
                    mostrarAnalise(err.data, "Confirmação necessária");
                    mostrar("Subida cancelada. O saldo do ano vivo não mudou.", "info");
                    return;
                }
                data = await api("POST", { acao: "subir", id: balanco.ID, usuario: usuario(), confirmarFora: true });
            }
            mostrar(data.message, "success");
            if (data.comparativo) mostrarComparacao(data.comparativo);
            painelContagem.style.display = "none";
            balanco = null;
            itens = [];
            await carregar();
        } catch (err) {
            if (err.data && err.data.erros) mostrarAnalise(err.data, "Pendências");
            mostrar(err.message, "error");
        } finally {
            subirBtn.disabled = false;
        }
    }

    function importarPlanilha(buffer) {
        const livro = XLSX.read(buffer, { type: "array" });
        const folha = livro.Sheets[livro.SheetNames[0]];
        const linhas = XLSX.utils.sheet_to_json(folha, { defval: "" });
        if (!linhas.length) {
            mostrar("A planilha não tem linhas.", "error");
            return;
        }
        const novo = linhas.map((row) => {
            const porNome = {};
            Object.keys(row).forEach((k) => { porNome[String(k).trim().toUpperCase()] = row[k]; });
            return {
                codigo: String(porNome.CODIGO || "").trim().toUpperCase(),
                descricao: "",
                armazem: String(porNome.ARMAZEM || "").trim(),
                endereco: String(porNome.ENDERECO || "").trim(),
                quantidade: porNome.QUANTIDADE !== undefined && porNome.QUANTIDADE !== ""
                    ? porNome.QUANTIDADE
                    : (porNome.QNT !== undefined ? porNome.QNT : ""),
                saldoRef: null,
                idLote: Number.isInteger(Number(porNome.ID_LOTE)) && Number(porNome.ID_LOTE) > 0 ? Number(porNome.ID_LOTE) : null,
                marcar: false
            };
        }).filter((item) => item.codigo);
        novo.forEach((item) => { item.marcar = numero(item.quantidade) > 0; });
        if (!novo.length) {
            mostrar("Não achei a coluna CODIGO.", "error");
            return;
        }
        lerGrade();
        if (itens.length && !window.confirm(
            "Acrescentar " + novo.length.toLocaleString("pt-BR") + " linhas nesta tela?\n\nAs " +
            itens.length.toLocaleString("pt-BR") + " linhas que já estão nesta tela continuam.\n\n" +
            "O Salvar grava esta tela inteira. Se a aba foi aberta antes de outro salvamento, recarregue a página antes de importar."
        )) return;
        itens = itens.concat(novo);
        sujo = true;
        render();
        consultarFotos(novo.map((item) => item.codigo))
            .then(() => render())
            .catch((err) => mostrar(err.message, "error"));
        const marcadas = novo.filter((item) => item.marcar).length;
        mostrar(
            novo.length.toLocaleString("pt-BR") + " linhas acrescentadas. A contagem ficou com " +
            itens.length.toLocaleString("pt-BR") + " linhas. " +
            marcadas.toLocaleString("pt-BR") + " linhas novas estão marcadas para etiqueta. Salve para gravar e gerar o ID das novas.",
            "info"
        );
    }

    function exportar() {
        lerGrade();
        const dados = itens.map((item) => ({
            CODIGO: item.codigo,
            DESCRICAO: item.descricao,
            ARMAZEM: item.armazem,
            ENDERECO: item.endereco,
            QUANTIDADE: numero(item.quantidade),
            SALDO_ATUAL: item.saldoRef,
            ID_LOTE: item.idLote || ""
        }));
        const livro = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(livro, XLSX.utils.json_to_sheet(dados), "Contagem");
        XLSX.writeFile(livro, "balanco-" + (balanco ? balanco.ANO : "contagem") + ".xlsx");
    }

    function modelo() {
        const livro = XLSX.utils.book_new();
        const folha = XLSX.utils.json_to_sheet([{ CODIGO: "", ARMAZEM: "", ENDERECO: "", QUANTIDADE: "" }]);
        XLSX.utils.book_append_sheet(livro, folha, "Contagem");
        XLSX.writeFile(livro, "modelo-balanco.xlsx");
    }

    if (window.SGCPermissoes) {
        try {
            await window.SGCPermissoes.carregar();
            if (!window.SGCPermissoes.podeAcessar("balanco-anual")) {
                alert("Acesso negado. Você não tem permissão para o Balanço Anual.");
                window.location.href = "/menu.html";
                return;
            }
        } catch (e) {
            console.warn("Falha ao carregar permissões:", e);
        }
    }

    abrirBtn.addEventListener("click", abrir);
    document.getElementById("adicionarBtn").addEventListener("click", () => {
        lerGrade();
        itens.push(linhaVazia());
        sujo = true;
        render();
    });
    document.getElementById("salvarBtn").addEventListener("click", () => salvar().catch((err) => mostrar(err.message, "error")));
    document.getElementById("revisarBtn").addEventListener("click", () => revisar("revisar"));
    document.getElementById("simularBtn").addEventListener("click", () => revisar("simular"));
    relatorioBtn.addEventListener("click", relatorio);
    document.getElementById("exportarDifBtn").addEventListener("click", exportarDif);
    filtroDif.addEventListener("input", renderLinhasDif);
    corpoViradas.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-virada]");
        if (!btn) return;
        verVirada(btn.dataset.virada).catch((err) => mostrar(err.message, "error"));
    });
    subirBtn.addEventListener("click", subir);
    function htmlRetiradas(lista) {
        const painel = document.getElementById("painelRetiradas");
        if (!painel) return;
        painel.style.display = "block";
        if (!lista.length) {
            painel.innerHTML = "<p>Nenhuma linha retirada desde a proteção nova. O que saiu antes disso não ficou guardado.</p>";
            return;
        }
        painel.innerHTML = `<p><strong>${lista.length.toLocaleString("pt-BR")}</strong> linhas saíram da contagem e podem voltar. Se a etiqueta antiga ainda existir, ela volta com o mesmo ID. Devolver recarrega o balanço salvo.</p>
            <button type="button" id="restaurarBtn" class="btn-secundario">Devolver estas linhas</button>
            <ul>${lista.slice(0, 30).map((linha) => `<li>#${esc(linha.ID_LOTE || "—")} ${esc(linha.CODIGO)} · ${esc(linha.ENDERECO || "—")} · qtd ${esc(fmtQtd(linha.QUANTIDADE))}</li>`).join("")}</ul>`
            + (lista.length > 30 ? "<p>Há mais linhas guardadas. As primeiras 100 podem ser devolvidas juntas.</p>" : "");
        const botao = document.getElementById("restaurarBtn");
        if (botao) botao.addEventListener("click", () => {
            restaurarRetiradas(lista.map((linha) => linha.ID)).catch((err) => mostrar(err.message, "error"));
        });
    }

    async function verRetiradas() {
        if (!balanco) return;
        mostrar("Buscando linhas retiradas...", "info");
        const data = await api("POST", { acao: "retiradas", id: balanco.ID, usuario: usuario() });
        htmlRetiradas(data.retiradas || []);
        mostrar((data.retiradas || []).length
            ? "Linhas retiradas listadas abaixo da contagem."
            : "Nenhuma linha retirada desde a proteção nova.", "info");
    }

    async function restaurarRetiradas(ids) {
        if (!balanco || !ids.length) return;
        if (sujo && !window.confirm("Há alteração não salva nesta tela. Devolver as linhas recarrega o balanço e descarta o que não foi salvo. Continuar?")) return;
        mostrar("Devolvendo linhas...", "info");
        const data = await api("POST", {
            acao: "restaurar",
            id: balanco.ID,
            versao: Number(balanco.VERSAO),
            ids,
            usuario: usuario()
        });
        aplicarBalanco(data.balanco);
        await verRetiradas();
        mostrar(data.message, "success");
    }

    document.getElementById("limparBtn").addEventListener("click", () => {
        lerGrade();
        if (!itens.length) return;
        if (!window.confirm(
            "Esvaziar só esta tela?\n\nO balanço no servidor não muda agora. Se você salvar com a tela vazia, o site pede confirmação antes de tirar as etiquetas."
        )) return;
        itens = [];
        sujo = true;
        render();
    });
    document.getElementById("recuperarBtn").addEventListener("click", () => {
        verRetiradas().catch((err) => mostrar(err.message, "error"));
    });
    document.getElementById("modeloBtn").addEventListener("click", modelo);
    document.getElementById("exportarBtn").addEventListener("click", exportar);
    document.getElementById("etiquetasBtn").addEventListener("click", () => {
        lerGrade();
        imprimirEtiquetas(itens.filter((item) => item.marcar));
    });
    document.getElementById("marcarTodas").addEventListener("change", () => {
        const marcar = document.getElementById("marcarTodas").checked;
        lerGrade();
        linhasVisiveis().forEach(({ item }) => {
            if (numero(item.quantidade) > 0) item.marcar = marcar;
        });
        render();
    });
    document.getElementById("escolherPlanilhaBtn").addEventListener("click", () => arquivo.click());
    arquivo.addEventListener("change", () => {
        const file = arquivo.files && arquivo.files[0];
        arquivo.value = "";
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => importarPlanilha(reader.result);
        reader.readAsArrayBuffer(file);
    });
    filtro.addEventListener("input", () => {
        lerGrade();
        render();
    });
    gradeBody.addEventListener("click", (e) => {
        const fotoBtn = e.target.closest(".bal-foto-btn");
        if (fotoBtn) {
            const codigo = fotoBtn.getAttribute("data-foto");
            const idx = Number(fotoBtn.closest("tr").dataset.idx);
            const descricao = itens[idx] ? itens[idx].descricao : "";
            carregarThumb(fotoBtn).then(() => abrirZoom(codigo, descricao));
            return;
        }
        const etiquetaBtn = e.target.closest("[data-acao='etiqueta']");
        if (etiquetaBtn) {
            lerGrade();
            const idxEtq = Number(etiquetaBtn.closest("tr").dataset.idx);
            imprimirEtiquetas([itens[idxEtq]]);
            return;
        }
        const btn = e.target.closest("[data-acao='excluir']");
        if (!btn) return;
        lerGrade();
        const idx = Number(btn.closest("tr").dataset.idx);
        itens.splice(idx, 1);
        sujo = true;
        render();
    });
    gradeBody.addEventListener("change", (e) => {
        lerGrade();
        if (e.target && e.target.matches('[data-campo="quantidade"]')) {
            const tr = e.target.closest("tr");
            const caixa = tr && tr.querySelector('[data-campo="marcar"]');
            const idx = tr ? Number(tr.dataset.idx) : -1;
            const pode = idx >= 0 && numero(itens[idx] && itens[idx].quantidade) > 0;
            if (caixa) {
                caixa.disabled = !pode;
                if (!pode) caixa.checked = false;
            }
        }
        if (e.target && (e.target.matches('[data-campo="marcar"]') || e.target.matches('[data-campo="quantidade"]'))) {
            sincronizarMarcarTodas();
            atualizarBotaoEtiquetas();
        }
        atualizarResumo();
        const tr = e.target.closest("tr");
        if (tr && e.target.matches('[data-campo="codigo"]')) {
            atualizarFotoDaLinha(tr);
        }
    });
    document.getElementById("fotoZoom").addEventListener("click", fecharZoom);
    document.querySelector("#fotoZoom .foto-zoom-card").addEventListener("click", (e) => e.stopPropagation());
    document.getElementById("fotoZoomAnt").addEventListener("click", () => mudarZoom(-1));
    document.getElementById("fotoZoomProx").addEventListener("click", () => mudarZoom(1));
    document.addEventListener("keydown", (e) => {
        if (document.getElementById("fotoZoom").hidden) return;
        if (e.key === "Escape") fecharZoom();
        if (e.key === "ArrowLeft") {
            e.preventDefault();
            mudarZoom(-1);
        }
        if (e.key === "ArrowRight") {
            e.preventDefault();
            mudarZoom(1);
        }
    });

    try {
        mostrar("Carregando balanço...", "info");
        await carregar();
        if (!balanco) mostrar("Abra o ano da contagem. O estoque ainda é " + anoVivo + ".", "info");
        else statusMessage.style.display = "none";
    } catch (err) {
        mostrar(err.message, "error");
    }
});
