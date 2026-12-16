/**
 * Catálogo central de link_id do SGC.
 * Fonte da matriz de permissões e filtro de menu/home.
 *
 * Convenção: kebab-case, estável no tempo.
 * Admin-only: marcado com admin_only (visual); a permissão real é a tabela.
 */

export const MENU_CATALOG = [
  // ----- Geral / Home -----
  {
    id: "home",
    label: "Menu Principal",
    icon: "fa-home",
    section: "geral",
    section_label: "Geral",
    url: "/menu.html",
  },

  // ----- Embalagem — Operações -----
  {
    id: "nova-requisicao",
    label: "Nova Requisição",
    icon: "fa-file-circle-plus",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/requisicoes/novaRequisicao.html",
  },
  {
    id: "consultar-requisicoes",
    label: "Consultar Requisições",
    icon: "fa-magnifying-glass",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/requisicoes/consulta.html",
  },
  {
    id: "requisicoes",
    label: "Requisições",
    icon: "fa-file-lines",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/requisicoes/requisicoes.html",
    nav_id: "nav-requisicoes",
  },
  {
    id: "saida-rapida",
    label: "Saída Rápida (QR)",
    icon: "fa-qrcode",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/kardex/saidaRapida.html",
    nav_id: "nav-saida-rapida",
  },
  {
    id: "check-etiqueta",
    label: "CHECK Etiqueta",
    icon: "fa-clipboard-check",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/kardex/checkEtiqueta.html",
    nav_id: "nav-check-etiqueta",
  },
  {
    id: "estoque",
    label: "Gerenciar Estoque",
    icon: "fa-archive",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/kardex/estoque.html",
    nav_id: "nav-estoque",
  },
  {
    id: "mapa-enderecos",
    label: "Mapa de Endereços",
    icon: "fa-map-location-dot",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/kardex/mapaEnderecos.html",
    nav_id: "nav-mapa-enderecos",
  },
  {
    id: "inventario-ciclico",
    label: "Inventário Cíclico",
    icon: "fa-clipboard-check",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/inventario/inventarioCiclico.html",
    nav_id: "nav-inventario-ciclico",
  },
  {
    id: "balanco-anual",
    label: "Balanço Anual",
    icon: "fa-scale-balanced",
    section: "emb-operacoes",
    section_label: "Embalagem · Operações",
    url: "/modules/embalagem/inventario/balancoAnual.html",
    nav_id: "nav-balanco-anual",
  },

  // ----- Embalagem — Compras -----
  {
    id: "orcamentos",
    label: "Orçamentos",
    icon: "fa-file-signature",
    section: "emb-compras",
    section_label: "Embalagem · Compras",
    url: "/modules/embalagem/orcamentos/orcamentos.html",
    nav_id: "nav-orcamentos",
  },
  {
    id: "racional-compras",
    label: "Racional de compras",
    icon: "fa-calculator",
    section: "emb-compras",
    section_label: "Embalagem · Compras",
    url: "/modules/embalagem/racional/racional.html",
    nav_id: "nav-racional",
  },

  // ----- Embalagem — Engenharia -----
  {
    id: "engenharia-embalagens",
    label: "Desenvolvimento de embalagens",
    icon: "fa-pen-ruler",
    section: "design-engenharia",
    section_label: "Design · Engenharia",
    url: "/modules/embalagem/engenharia/engenharia.html",
    nav_id: "nav-engenharia",
  },

  // ----- Embalagem — NF -----
  {
    id: "lancamento-nf",
    label: "Lançamento NF",
    icon: "fa-file-invoice",
    section: "emb-notas",
    section_label: "Embalagem · Notas Fiscais",
    url: "/modules/embalagem/nf/lancamentoNF.html",
    nav_id: "nav-lancamento-nf",
  },
  {
    id: "status-nf",
    label: "Status NF",
    icon: "fa-barcode",
    section: "emb-notas",
    section_label: "Embalagem · Notas Fiscais",
    url: "/modules/embalagem/nf/statusNF.html",
    nav_id: "nav-status-nf",
  },

  // ----- Embalagem — Relatórios / Saving -----
  {
    id: "saving-compras",
    label: "Saving de Compras",
    icon: "fa-piggy-bank",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/saving/savingCompras.html",
    nav_id: "nav-saving",
  },
  {
    id: "custo-alvo",
    label: "Custo Alvo",
    icon: "fa-bullseye",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/saving/custoAlvo.html",
    nav_id: "nav-custo-alvo",
  },
  {
    id: "relatorios",
    label: "Relatórios",
    icon: "fa-chart-bar",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/relatorios/relatorios.html",
    nav_id: "nav-relatorios",
  },
  {
    id: "relatorio-baixa-periodo",
    label: "Baixa por Período",
    icon: "fa-chart-line",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/relatorios/relatorioBaixaPorPeriodo.html",
  },
  {
    id: "consumo-medio",
    label: "Consumo Médio",
    icon: "fa-box",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/kardex/consumoMedio.html",
  },
  {
    id: "relatorio-requisicoes",
    label: "Relatório de Requisições",
    icon: "fa-clipboard-list",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/relatorios/relatorioRequisicoes.html",
  },
  {
    id: "relatorio-saldo",
    label: "Saldo em Estoque",
    icon: "fa-boxes-stacked",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/relatorios/relatorioSaldo.html",
  },
  {
    id: "relatorio-acuracidade",
    label: "Acuracidade",
    icon: "fa-bullseye",
    section: "emb-relatorios",
    section_label: "Embalagem · Relatórios",
    url: "/modules/embalagem/relatorios/relatorioAcuracidade.html",
  },

  // ----- Cadastros -----
  {
    id: "cadastro-produtos",
    label: "Produtos",
    icon: "fa-box-open",
    section: "cadastros",
    section_label: "Cadastros",
    url: "/shared/cadastros/cadastroProdutos.html",
    nav_id: "nav-produtos",
  },
  {
    id: "cadastro-linhas",
    label: "Linhas",
    icon: "fa-layer-group",
    section: "cadastros",
    section_label: "Cadastros",
    url: "/shared/cadastros/cadastroLinhas.html",
    nav_id: "nav-linhas",
  },
  {
    id: "cadastro-marcas",
    label: "Marcas",
    icon: "fa-tag",
    section: "cadastros",
    section_label: "Cadastros",
    url: "/shared/cadastros/cadastroMarcas.html",
    nav_id: "nav-marcas",
  },
  {
    id: "cadastro-modelos",
    label: "Modelos",
    icon: "fa-mobile-screen",
    section: "cadastros",
    section_label: "Cadastros",
    url: "/shared/cadastros/cadastroModelos.html",
    nav_id: "nav-modelos",
  },
  {
    id: "cadastro-fornecedores",
    label: "Fornecedores",
    icon: "fa-truck",
    section: "cadastros",
    section_label: "Cadastros",
    url: "/shared/cadastros/cadastroFornecedores.html",
    nav_id: "nav-fornecedores",
  },
  {
    id: "usuarios",
    label: "Usuários",
    icon: "fa-users",
    section: "cadastros",
    section_label: "Cadastros",
    url: "/shared/cadastros/cadastroUsuarios.html",
    nav_id: "nav-usuarios",
    admin_only: true,
  },

  // ----- Design -----
  {
    id: "design-mockups",
    label: "Mockups",
    icon: "fa-images",
    section: "design",
    section_label: "Design",
    url: "/modules/design/mockups/mockups.html",
    nav_id: "nav-design-mockups",
  },

  // ----- Gestão de Projetos -----
  {
    id: "projetos-kanban",
    label: "Kanban de projetos",
    icon: "fa-table-columns",
    section: "design-projetos",
    section_label: "Design · Gestão de Projetos",
    url: "/modules/projetos/kanban/kanban.html",
    nav_id: "nav-projetos-kanban",
  },

  // ----- Comercial — Capas -----
  {
    id: "pedido-capa",
    label: "Pedidos de Capas",
    icon: "fa-clipboard-list",
    section: "com-capas",
    section_label: "Comercial · Capas",
    url: "/modules/comercial/pedidos/pedidos.html",
    nav_id: "nav-pedidos-capa",
  },
  {
    id: "pedido-capa-novo",
    label: "Novo Pedido de Capa",
    icon: "fa-file-circle-plus",
    section: "com-capas",
    section_label: "Comercial · Capas",
    url: "/modules/comercial/pedidos/novoPedido.html",
    nav_id: "nav-novo-pedido-capa",
  },
  {
    id: "capa-depara",
    label: "De/para de Capas",
    icon: "fa-right-left",
    section: "com-capas",
    section_label: "Comercial · Capas",
    url: "/modules/comercial/depara/deparaCapas.html",
    nav_id: "nav-capa-depara",
  },
  {
    id: "preview-capa",
    label: "Preview de Capas",
    icon: "fa-mobile-screen-button",
    section: "com-capas",
    section_label: "Comercial · Capas",
    url: "/modules/producao/capas/previewCapa.html",
    nav_id: "nav-preview-capa",
  },
  {
    id: "pedido-capa-producao",
    label: "Fila de Capas",
    icon: "fa-industry",
    section: "design-personalizadas",
    section_label: "Design · Personalizadas",
    url: "/modules/comercial/pedidos/pedidos.html?fila=1",
    nav_id: "nav-fila-capas",
  },

  // ----- Cadastros de Produção -----
  {
    id: "cadastro-operacoes",
    label: "Operações",
    icon: "fa-gears",
    section: "cadastros-producao",
    section_label: "Cadastros de Produção",
    url: "/modules/producao/cadastros/cadastroOperacoes.html",
    nav_id: "nav-cadastro-operacoes",
  },
  {
    id: "cadastro-estrutura-produto",
    label: "Estrutura de Produto",
    icon: "fa-sitemap",
    section: "cadastros-producao",
    section_label: "Cadastros de Produção",
    url: "/modules/producao/cadastros/cadastroEstruturaProduto.html",
    nav_id: "nav-cadastro-estrutura-produto",
  },
  {
    id: "cadastro-recursos",
    label: "Recursos",
    icon: "fa-industry",
    section: "cadastros-producao",
    section_label: "Cadastros de Produção",
    url: "/modules/producao/cadastros/cadastroRecursos.html",
    nav_id: "nav-cadastro-recursos",
  },

  // ----- Configurações -----
  {
    id: "configuracoes",
    label: "Configurações Gerais",
    icon: "fa-cog",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/configuracoes.html",
    nav_id: "nav-configuracoes",
  },
  {
    id: "config-notificacoes",
    label: "Notificações",
    icon: "fa-bell",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/configNotificacoes.html",
    nav_id: "nav-config-notificacoes",
  },
  {
    id: "avisos-email",
    label: "Avisos por e-mail",
    icon: "fa-envelope",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/avisosEmail.html",
    nav_id: "nav-avisos-email",
  },
  {
    id: "config-inventario",
    label: "Config. Inventário Cíclico",
    icon: "fa-clipboard-check",
    section: "config",
    section_label: "Configurações",
    url: "/modules/embalagem/inventario/configInventario.html",
  },
  {
    id: "calendario-produtivo",
    label: "Calendário Produtivo",
    icon: "fa-calendar-days",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/calendarioProdutivo.html",
  },
  {
    id: "niveis",
    label: "Cargos",
    icon: "fa-user-tie",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/niveis.html",
    nav_id: "nav-niveis",
    admin_only: true,
  },
  {
    id: "permissoes",
    label: "Matriz de Permissões",
    icon: "fa-key",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/permissoes.html",
    nav_id: "nav-permissoes",
    admin_only: true,
  },
  {
    id: "apis",
    label: "API's",
    icon: "fa-plug",
    section: "config",
    section_label: "Configurações",
    url: "/shared/config/apis.html",
    nav_id: "nav-apis",
    admin_only: true,
  },
];

/**
 * Ações especiais (não aparecem no menu, mas controlam botões/APIs).
 * Adicione aqui quando precisar de feature-flag fina.
 */
export const ACOES_ESPECIAIS = [
  {
    id: "usuarios-gerenciar",
    label: "Gerenciar usuários (criar/editar/excluir)",
    desc: "CRUD completo em cadastro de usuários",
    icon: "fa-user-gear",
  },
  {
    id: "config-editar",
    label: "Editar configurações do sistema",
    desc: "Salvar inventário, calendário, notificações",
    icon: "fa-sliders",
  },
  // --- Estoque / movimentações (botões em Gerenciar Estoque) ---
  {
    id: "estoque-entrada",
    label: "Estoque: ENTRADA",
    desc: "Botão Entrada em Gerenciar Estoque",
    icon: "fa-arrow-up",
  },
  {
    id: "estoque-saida",
    label: "Estoque: SAÍDA",
    desc: "Botão Saída em Gerenciar Estoque",
    icon: "fa-arrow-down",
  },
  {
    id: "estoque-zerar-endereco",
    label: "Estoque: ZERAR ENDEREÇO",
    desc: "Zerar saldo de um endereço específico",
    icon: "fa-location-crosshairs",
  },
  {
    id: "estoque-zerar-codigo",
    label: "Estoque: ZERAR CÓDIGO",
    desc: "Zerar todo o saldo do código (todos os endereços)",
    icon: "fa-triangle-exclamation",
  },
  {
    id: "estoque-alterar-endereco",
    label: "Estoque: ALTERAR ENDEREÇO",
    desc: "Transferir saldo entre endereços",
    icon: "fa-right-left",
  },
  // --- Inventário cíclico ---
  {
    id: "inventario-gerar",
    label: "Inventário: Gerar nova lista",
    desc: "Botão Gerar Nova Lista no Inventário Cíclico",
    icon: "fa-clipboard-list",
  },
  {
    id: "balanco-subir",
    label: "Balanço: Subir saldo e virar o ano",
    desc: "Não libera a virada. Somente o cargo administrador grava o saldo e muda o ano vivo",
    icon: "fa-scale-balanced",
  },
  {
    id: "engenharia-embalagens-editar",
    label: "Embalagens: editar",
    desc: "Criar, alterar, duplicar e enviar o desenvolvimento de embalagens",
    icon: "fa-pen",
  },
  {
    id: "engenharia-embalagens-aprovar",
    label: "Embalagens: aprovar",
    desc: "Aprovar a versão e abrir a necessidade de compra",
    icon: "fa-check",
  },
  {
    id: "racional-valida-claro",
    label: "Racional: validar Claro",
    desc: "Confirma a quantidade do canal Claro no racional de compras",
    icon: "fa-check",
  },
  {
    id: "racional-valida-vivo",
    label: "Racional: validar Vivo",
    desc: "Confirma a quantidade do canal Vivo no racional de compras",
    icon: "fa-check",
  },
  {
    id: "racional-valida-comercial",
    label: "Racional: validar Comercial",
    desc: "Confirma a quantidade do canal Comercial no racional de compras",
    icon: "fa-check",
  },
  {
    id: "racional-valida-online",
    label: "Racional: validar On line",
    desc: "Confirma a quantidade do canal On line no racional de compras",
    icon: "fa-check",
  },
  {
    id: "racional-valida-quiosque",
    label: "Racional: validar Quiosque",
    desc: "Confirma a quantidade do canal Quiosque no racional de compras",
    icon: "fa-check",
  },
  {
    id: "racional-valida-est",
    label: "Racional: validar Est. adicional",
    desc: "Confirma a quantidade de estoque adicional no racional de compras",
    icon: "fa-check",
  },
];

/** Mapa nav_id HTML → link_id (para filtrar o menu lateral) */
export function buildNavIdToLinkId() {
  const map = {};
  for (const link of MENU_CATALOG) {
    if (link.nav_id) map[link.nav_id] = link.id;
  }
  return map;
}

/** Mapa path/filename → link_id */
export function buildPathToLinkId() {
  const map = {};
  for (const link of MENU_CATALOG) {
    if (!link.url) continue;
    const file = link.url.split("/").pop().replace(/\.html$/i, "").toLowerCase();
    map[file] = link.id;
    map[link.url.toLowerCase()] = link.id;
  }
  // aliases de páginas que compartilham o mesmo link_id
  map["novarequisicao"] = "nova-requisicao";
  map["consulta"] = "consultar-requisicoes";
  map["detalhes"] = "consultar-requisicoes";
  map["requisicoes"] = "requisicoes";
  map["saidarapida"] = "saida-rapida";
  map["checketiqueta"] = "check-etiqueta";
  map["estoque"] = "estoque";
  map["mapaenderecos"] = "mapa-enderecos";
  map["inventariociclico"] = "inventario-ciclico";
  map["balancoanual"] = "balanco-anual";
  map["configinventario"] = "config-inventario";
  map["lancamentonf"] = "lancamento-nf";
  map["statusnf"] = "status-nf";
  map["savingcompras"] = "saving-compras";
  map["custoalvo"] = "custo-alvo";
  map["relatorios"] = "relatorios";
  map["relatoriobaixaporperiodo"] = "relatorio-baixa-periodo";
  map["consumomedio"] = "consumo-medio";
  map["relatoriorequisicoes"] = "relatorio-requisicoes";
  map["relatoriosaldo"] = "relatorio-saldo";
  map["relatorioacuracidade"] = "relatorio-acuracidade";
  map["relatorionecessidadecompras"] = "relatorios";
  map["cadastroprodutos"] = "cadastro-produtos";
  map["cadastrofornecedores"] = "cadastro-fornecedores";
  map["cadastrousuarios"] = "usuarios";
  map["previewcapa"] = "preview-capa";
  map["pedidos"] = "pedido-capa";
  map["novopedido"] = "pedido-capa-novo";
    map["deparacapas"] = "capa-depara";
  map["detalhepedido"] = "pedido-capa";
  map["filaproducao"] = "pedido-capa-producao";
  map["mockups"] = "design-mockups";
  map["kanban"] = "projetos-kanban";
  map["cadastrooperacoes"] = "cadastro-operacoes";
  map["cadastroestruturaproduto"] = "cadastro-estrutura-produto";
  map["cadastrorecursos"] = "cadastro-recursos";
  map["configuracoes"] = "configuracoes";
  map["confignotificacoes"] = "config-notificacoes";
  map["avisosemail"] = "avisos-email";
  map["calendarioprodutivo"] = "calendario-produtivo";
  map["niveis"] = "niveis";
  map["permissoes"] = "permissoes";
  map["apis"] = "apis";
  map["menu"] = "home";
  map["index"] = "home";
  return map;
}
