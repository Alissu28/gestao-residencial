// =========================================================
// CONFIGURAÇÃO DO SUPABASE
// =========================================================
const SUPABASE_URL = 'https://bmcsutuapnkgdzlsvbox.supabase.co';
const SUPABASE_KEY = 'sb_publishable_tmyvceTKYJMrr907MgGbwQ_0mvlX3F0';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

// =========================================================
// ESTADO GLOBAL
// =========================================================
let usuarioAtual = null;
let membroLogado = null;
let canalRealtime = null;
let timerRealtime = null;

// Navegação
let moduloAtual = 'cockpit';
const subAbasAtuais = {
  tarefas: 'afazeres',
  mercado: 'carrinho',
  financas: 'resumo',
};

// Tarefas
let tarefas = [];
let membros = [];
let categorias = [];
let placarSemanal = [];
let editandoTarefaId = null;
let trocaRapidaTarefaId = null;
const caixasSubAberta = new Set();
let offsetSemana = 0;

let filtroStatusAfazeres = 'todos';
let filtroPessoaAfazeres = 'todos';
let filtroCatAfazeres = 'todas';
let buscaAfazeres = '';

let limiteConcluidos = 10;
let buscaConcluidos = '';
let filtroCatConcluidos = 'todas';
let filtroPessoaConcluidos = 'todos';

// Mercado
let produtos = [];
let compras = [];
let itensCompra = [];
let editandoCompraId = null;
let editandoProdutoId = null;
let fotoBase64Atual = null;
let filtroStatusMercado = 'todos';
let filtroCorredorMercado = 'todos';
let buscaMercado = '';
let buscaCatalogo = '';
let filtroCorredorCatalogo = 'todos';
const comprasHistoricoExpandidas = new Set();

// Finanças
let contasFin = [];
let categoriasFin = [];
let lancamentosFin = [];
let metasFin = [];
let editandoLancamentoId = null;
let mesFinanceiroAtual = new Date().toLocaleDateString('en-CA').slice(0, 7); // 'YYYY-MM'
let filtroTipoFin = 'todos';
let filtroContaFin = 'todas';
let filtroCatFin = 'todas';
let buscaFin = '';

// Gráficos Chart.js
const graficos = {};

const CORREDORES_ICONES = {
  'Hortifruti': '🥬',
  'Açougue': '🥩',
  'Padaria & Frios': '🧀',
  'Mercearia': '🍝',
  'Bebidas': '🥤',
  'Limpeza': '🧹',
  'Higiene': '🧴',
  'Pets': '🐾',
  'Outros': '📦',
};

const DIAS_SEMANA_NOMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// =========================================================
// UTILITÁRIOS & FORMATAÇÃO
// =========================================================
function hojeLocalISO() {
  return new Date().toLocaleDateString('en-CA');
}

function escaparHTML(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}

function formatarMoeda(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatarQtd(qtd) {
  return Number(qtd || 0).toLocaleString('pt-BR', {
    maximumFractionDigits: 3,
  });
}

function formatarDataCurta(dataISO) {
  if (!dataISO) return '';
  const hoje = hojeLocalISO();
  if (dataISO === hoje) return 'Hoje';
  const [, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}`;
}

function formatarDataBR(dataISO) {
  if (!dataISO) return '';
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

function formatarDataHoraConclusao(isoString) {
  if (!isoString) return 'Concluída';
  const dt = new Date(isoString);
  const dia = String(dt.getDate()).padStart(2, '0');
  const mes = String(dt.getMonth() + 1).padStart(2, '0');
  const hora = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${dia}/${mes} às ${hora}:${min}`;
}

function formatarMesReferencia(ym) {
  const [ano, mes] = ym.split('-').map(Number);
  const dt = new Date(ano, mes - 1, 1);
  return dt.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

function deslocarMes(ym, delta) {
  const [ano, mes] = ym.split('-').map(Number);
  const dt = new Date(ano, mes - 1 + delta, 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function atualizarIcones() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

function mostrarToast(mensagem, tipo = 'sucesso') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast-item ${tipo}`;
  el.textContent = mensagem;
  container.appendChild(el);

  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2900);
}

function destruirGrafico(chave) {
  if (graficos[chave]) {
    graficos[chave].destroy();
    delete graficos[chave];
  }
}

// =========================================================
// NAVEGAÇÃO, MODAIS (BOTTOM SHEETS), TEMA E PRIVACIDADE
// =========================================================
const METADADOS_MODULOS = {
  cockpit: { eyebrow: 'Visão Geral', titulo: 'Cockpit da Casa' },
  tarefas: { eyebrow: 'Casa & Rotina', titulo: 'Tarefas da Casa' },
  mercado: { eyebrow: 'Compras & Despensa', titulo: 'Mercado & Lista' },
  financas: { eyebrow: 'Controle Financeiro', titulo: 'Gestão Financeira' },
  ajustes: { eyebrow: 'Preferências', titulo: 'Ajustes & Conta' },
};

function navegarModulo(modulo) {
  moduloAtual = modulo;
  document.body.setAttribute('data-modulo', modulo);

  document.querySelectorAll('.modulo-view').forEach((sec) => {
    if (sec.id && sec.id.startsWith('mod-')) {
      sec.classList.toggle('oculto', sec.id !== `mod-${modulo}`);
    }
  });

  document.querySelectorAll('.rail-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.modulo === modulo);
  });

  document.querySelectorAll('.dock-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.modulo === modulo);
  });

  const meta = METADADOS_MODULOS[modulo] || METADADOS_MODULOS.cockpit;
  document.getElementById('topbar-eyebrow').textContent = meta.eyebrow;
  document.getElementById('topbar-title').textContent = meta.titulo;

  if (modulo === 'cockpit') renderizarCockpit();
  if (modulo === 'tarefas') mudarSubAba('tarefas', subAbasAtuais.tarefas);
  if (modulo === 'mercado') mudarSubAba('mercado', subAbasAtuais.mercado);
  if (modulo === 'financas') mudarSubAba('financas', subAbasAtuais.financas);
  if (modulo === 'ajustes') renderizarConfiguracoes();

  window.scrollTo({ top: 0, behavior: 'smooth' });
  atualizarIcones();
}

function mudarSubAba(modulo, sub) {
  subAbasAtuais[modulo] = sub;

  document.querySelectorAll(`#subnav-${modulo} .seg-btn`).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.sub === sub);
  });

  document.querySelectorAll(`[id^="sub-${modulo}-"]`).forEach((view) => {
    view.classList.toggle('oculto', view.id !== `sub-${modulo}-${sub}`);
  });

  if (modulo === 'tarefas') {
    if (sub === 'afazeres') renderizarAfazeres();
    if (sub === 'semana') renderizarSemana();
    if (sub === 'concluidos') renderizarConcluidos();
    if (sub === 'estatisticas') renderizarEstatisticasTarefas();
  } else if (modulo === 'mercado') {
    if (sub === 'carrinho') renderizarModuloMercado();
    if (sub === 'historico') renderizarHistoricoMercado();
    if (sub === 'catalogo') renderizarCatalogoProdutos();
  } else if (modulo === 'financas') {
    if (sub === 'resumo') renderizarResumoFinanceiro();
    if (sub === 'lancamentos') renderizarLancamentosFinanceiros();
    if (sub === 'contas') renderizarContasFinanceiras();
    if (sub === 'metas') renderizarMetasFinanceiras();
  }

  atualizarIcones();
}

function abrirSheetPorId(id) {
  document.getElementById(id).classList.remove('oculto');
  atualizarIcones();
}

function fecharSheets() {
  document.querySelectorAll('.sheet-backdrop').forEach((el) => {
    el.classList.add('oculto');
  });
}

document.querySelectorAll('.sheet-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) fecharSheets();
  });
});

document.querySelectorAll('.rail-item[data-modulo], .dock-btn[data-modulo]').forEach((btn) => {
  btn.addEventListener('click', () => navegarModulo(btn.dataset.modulo));
});

document.querySelectorAll('#subnav-tarefas .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => mudarSubAba('tarefas', btn.dataset.sub));
});
document.querySelectorAll('#subnav-mercado .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => mudarSubAba('mercado', btn.dataset.sub));
});
document.querySelectorAll('#subnav-financas .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => mudarSubAba('financas', btn.dataset.sub));
});

document.getElementById('btn-desktop-quick-add').addEventListener('click', () => abrirSheetPorId('sheet-quick-add'));
document.getElementById('btn-mobile-quick-add').addEventListener('click', () => abrirSheetPorId('sheet-quick-add'));
document.getElementById('btn-ajustes-mobile').addEventListener('click', () => navegarModulo('ajustes'));

// Tema Claro / Escuro
function aplicarTema(modo) {
  const escuro = modo === 'dark';
  document.body.classList.toggle('dark', escuro);
  const icone = document.getElementById('icone-tema');
  if (icone) icone.setAttribute('data-lucide', escuro ? 'sun' : 'moon');
  atualizarIcones();

  if (moduloAtual === 'tarefas' && subAbasAtuais.tarefas === 'estatisticas') {
    renderizarEstatisticasTarefas();
  }
  if (moduloAtual === 'mercado' && subAbasAtuais.mercado === 'historico') {
    renderizarComparacaoProduto(document.getElementById('select-produto-comparacao').value);
  }
  if (moduloAtual === 'financas' && subAbasAtuais.financas === 'resumo') {
    renderizarResumoFinanceiro();
  }
}

aplicarTema(localStorage.getItem('tema-casa') || 'light');

document.getElementById('btn-toggle-tema').addEventListener('click', () => {
  const proximo = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('tema-casa', proximo);
  aplicarTema(proximo);
});

// Modo Privacidade (Ocultar valores)
let modoPrivadoAtivo = localStorage.getItem('privacidade-casa') === '1';

function aplicarPrivacidade() {
  document.body.classList.toggle('modo-privado', modoPrivadoAtivo);
  const icone = document.getElementById('icone-privacidade');
  if (icone) icone.setAttribute('data-lucide', modoPrivadoAtivo ? 'eye-off' : 'eye');
  atualizarIcones();
}

aplicarPrivacidade();

document.getElementById('btn-toggle-privacidade').addEventListener('click', () => {
  modoPrivadoAtivo = !modoPrivadoAtivo;
  localStorage.setItem('privacidade-casa', modoPrivadoAtivo ? '1' : '0');
  aplicarPrivacidade();
});

// =========================================================
// AUTENTICAÇÃO (E-MAIL + SENHA)
// =========================================================
function mostrarFeedbackLogin(mensagem, tipo = 'sucesso') {
  const box = document.getElementById('login-feedback');
  box.textContent = mensagem;
  box.className = `login-feedback ${tipo}`;
}

document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('input-login-email').value.trim().toLowerCase();
  const password = document.getElementById('input-login-senha').value;
  if (!email || !password) return;

  const btn = document.getElementById('btn-login-submit');
  btn.disabled = true;

  try {
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) throw error;
    mostrarFeedbackLogin('Entrando...', 'sucesso');
  } catch (err) {
    mostrarFeedbackLogin('E-mail ou senha inválidos: ' + (err.message || 'falha ao entrar.'), 'erro');
  } finally {
    btn.disabled = false;
  }
});

async function fazerLogout() {
  await db.auth.signOut();
}

document.getElementById('btn-logout-desktop').addEventListener('click', fazerLogout);
document.getElementById('btn-logout-ajustes').addEventListener('click', fazerLogout);

function atualizarIdentidadeLogada() {
  if (!usuarioAtual) return;
  const email = (usuarioAtual.email || '').trim().toLowerCase();
  membroLogado = membros.find((m) => (m.email || '').trim().toLowerCase() === email) || null;
  const nomeExibicao = membroLogado ? membroLogado.nome : email.split('@')[0];
  const inicial = (nomeExibicao.trim().charAt(0) || 'M').toUpperCase();

  document.getElementById('usuario-nome-logado').textContent = nomeExibicao;
  document.getElementById('usuario-email-logado').textContent = email;
  document.getElementById('ajustes-user-nome').textContent = nomeExibicao;
  document.getElementById('ajustes-user-email').textContent = email;

  const avatarEl = document.getElementById('user-avatar-rail');
  avatarEl.textContent = inicial;
  if (membroLogado && membroLogado.cor) avatarEl.style.background = membroLogado.cor;
}

// =========================================================
// CARREGAMENTO DE DADOS DO SUPABASE
// =========================================================
async function carregarBaseCasa() {
  const [resMembros, resCats] = await Promise.all([
    db.from('membros').select('*').order('nome', { ascending: true }),
    db.from('categorias').select('*').order('nome', { ascending: true }),
  ]);
  if (resMembros.error) throw resMembros.error;
  if (resCats.error) throw resCats.error;

  membros = resMembros.data || [];
  categorias = resCats.data || [];
  atualizarIdentidadeLogada();
  preencherSelectsComuns();
}

async function carregarTarefas() {
  const { data, error } = await db
    .from('tarefas')
    .select(`
      *,
      responsavel:membros!membro_id(id, nome, cor),
      quem_concluiu:membros!concluida_por(id, nome, cor),
      categorias(id, nome, icone),
      subtarefas(id, titulo, feita)
    `)
    .order('data_prevista', { ascending: true })
    .order('id', { ascending: false });

  if (error) throw error;

  tarefas = (data || []).map((t) => ({
    ...t,
    subtarefas: (t.subtarefas || []).sort((a, b) => a.id - b.id),
  }));

  const resPlacar = await db.from('placar_semanal').select('*');
  if (!resPlacar.error && resPlacar.data) placarSemanal = resPlacar.data;

  atualizarBadgesTarefas();
  renderizarPlacarSemanal();
  renderizarFiltrosAfazeres();

  if (moduloAtual === 'tarefas') {
    if (subAbasAtuais.tarefas === 'afazeres') renderizarAfazeres();
    if (subAbasAtuais.tarefas === 'semana') renderizarSemana();
    if (subAbasAtuais.tarefas === 'concluidos') renderizarConcluidos();
    if (subAbasAtuais.tarefas === 'estatisticas') renderizarEstatisticasTarefas();
  }
  if (moduloAtual === 'cockpit') renderizarCockpit();
}

async function carregarDadosMercado() {
  const [resProd, resComp, resItens] = await Promise.all([
    db.from('produtos').select('*').order('nome', { ascending: true }),
    db.from('compras').select('*').order('data', { ascending: false }).order('id', { ascending: false }),
    db.from('itens_compra').select('*').order('id', { ascending: true }),
  ]);
  if (resProd.error) throw resProd.error;
  if (resComp.error) throw resComp.error;
  if (resItens.error) throw resItens.error;

  produtos = resProd.data || [];
  compras = resComp.data || [];
  itensCompra = resItens.data || [];

  atualizarDatalistProdutos();
  atualizarBadgeMercado();

  if (moduloAtual === 'mercado') {
    if (subAbasAtuais.mercado === 'carrinho') renderizarModuloMercado();
    if (subAbasAtuais.mercado === 'historico') renderizarHistoricoMercado();
    if (subAbasAtuais.mercado === 'catalogo') renderizarCatalogoProdutos();
  }
  if (moduloAtual === 'cockpit') renderizarCockpit();
}

async function carregarDadosFinanceiros() {
  const [resContas, resCatsFin, resLanc, resMetas] = await Promise.all([
    db.from('contas_financeiras').select('*').order('id', { ascending: true }),
    db.from('categorias_financeiras').select('*').order('nome', { ascending: true }),
    db.from('lancamentos_financeiros').select('*').order('data_lancamento', { ascending: false }).order('id', { ascending: false }),
    db.from('metas_financeiras').select('*'),
  ]);
  if (resContas.error) throw resContas.error;
  if (resCatsFin.error) throw resCatsFin.error;
  if (resLanc.error) throw resLanc.error;
  if (resMetas.error) throw resMetas.error;

  contasFin = resContas.data || [];
  categoriasFin = resCatsFin.data || [];
  lancamentosFin = resLanc.data || [];
  metasFin = resMetas.data || [];

  preencherSelectsFinanceiros();

  if (moduloAtual === 'financas') {
    if (subAbasAtuais.financas === 'resumo') renderizarResumoFinanceiro();
    if (subAbasAtuais.financas === 'lancamentos') renderizarLancamentosFinanceiros();
    if (subAbasAtuais.financas === 'contas') renderizarContasFinanceiras();
    if (subAbasAtuais.financas === 'metas') renderizarMetasFinanceiras();
  }
  if (moduloAtual === 'cockpit') renderizarCockpit();
}

async function recarregarTudo() {
  await carregarBaseCasa();
  await Promise.all([carregarTarefas(), carregarDadosMercado(), carregarDadosFinanceiros()]);
  renderizarConfiguracoes();
  document.getElementById('status-conexao').textContent = 'Ao vivo';
  atualizarIcones();
}

function preencherSelectsComuns() {
  const selMembro = document.getElementById('select-membro');
  selMembro.innerHTML = membros.length === 0
    ? '<option value="">Cadastre um morador em Ajustes</option>'
    : membros.map((m) => `<option value="${m.id}">${escaparHTML(m.nome)}</option>`).join('');

  if (membroLogado && !editandoTarefaId) {
    selMembro.value = String(membroLogado.id);
  }

  const selCat = document.getElementById('select-categoria');
  selCat.innerHTML = '<option value="">Sem cômodo</option>' +
    categorias.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</option>`).join('');

  const fCatConc = document.getElementById('filtro-cat-concluidos');
  fCatConc.innerHTML = '<option value="todas">Todos os cômodos</option>' +
    categorias.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</option>`).join('');
  fCatConc.value = filtroCatConcluidos;

  const fPesConc = document.getElementById('filtro-pessoa-concluidos');
  fPesConc.innerHTML = '<option value="todos">Todos os moradores</option>' +
    membros.map((m) => `<option value="${m.id}">${escaparHTML(m.nome)}</option>`).join('');
  fPesConc.value = filtroPessoaConcluidos;
}

// =========================================================
// COCKPIT DA CASA
// =========================================================
function calcularSaldoConta(conta) {
  const inicial = Number(conta.saldo_inicial) || 0;
  const movs = lancamentosFin.filter((l) => String(l.conta_id) === String(conta.id) && l.status === 'pago');
  const delta = movs.reduce((acc, l) => {
    const val = Number(l.valor) || 0;
    return l.tipo === 'receita' ? acc + val : acc - val;
  }, 0);
  return inicial + delta;
}

function renderizarCockpit() {
  const hoje = hojeLocalISO();
  const mesAtual = hoje.slice(0, 7);

  // 1. Resumo Financeiro
  const contasSaldo = contasFin.filter((c) => c.ativa !== false && c.tipo !== 'cartao_credito');
  const saldoConsolidado = contasSaldo.reduce((acc, c) => acc + calcularSaldoConta(c), 0);

  const lancMes = lancamentosFin.filter((l) => l.mes_referencia === mesAtual);
  const receitasMes = lancMes.filter((l) => l.tipo === 'receita').reduce((acc, l) => acc + Number(l.valor), 0);
  const despesasMes = lancMes.filter((l) => l.tipo === 'despesa').reduce((acc, l) => acc + Number(l.valor), 0);

  document.getElementById('cockpit-saldo-geral').textContent = formatarMoeda(saldoConsolidado);
  document.getElementById('cockpit-receitas-mes').textContent = formatarMoeda(receitasMes);
  document.getElementById('cockpit-despesas-mes').textContent = formatarMoeda(despesasMes);

  // 2. Ritmo de Tarefas
  const pendentes = tarefas.filter((t) => !t.concluida);
  const concluidas = tarefas.filter((t) => t.concluida);
  const atrasadas = pendentes.filter((t) => t.data_prevista < hoje);
  const total = tarefas.length;
  const pct = total === 0 ? 0 : Math.round((concluidas.length / total) * 100);

  document.getElementById('cockpit-tarefas-resumo').textContent =
    `${pendentes.length} pendente(s) • ${atrasadas.length} atrasada(s)`;
  document.getElementById('cockpit-ring-pct').textContent = `${pct}%`;

  const circunferencia = 2 * Math.PI * 34; // ~213.6
  const offset = circunferencia - (pct / 100) * circunferencia;
  document.getElementById('cockpit-ring-fill').style.strokeDashoffset = String(offset);

  const placarMini = document.getElementById('cockpit-placar-mini');
  const ativosPlacar = placarSemanal.filter((p) => p.total_pontos > 0 || p.total_concluidas > 0);
  placarMini.innerHTML = ativosPlacar.length === 0
    ? '<span style="font-size:0.82rem;color:var(--text-secondary);">Conclua tarefas para pontuar no placar semanal.</span>'
    : ativosPlacar.slice(0, 4).map((p) => `
        <span class="placar-chip">
          <span class="dot-cor" style="background:${p.cor}"></span>
          <span>${escaparHTML(p.nome)}: <strong>${p.total_pontos} pts</strong></span>
        </span>
      `).join('');

  // 3. Próximas Tarefas
  const boxTarefas = document.getElementById('cockpit-lista-tarefas');
  boxTarefas.innerHTML = pendentes.length === 0
    ? '<div class="empty-state" style="padding:18px;">Tudo limpo por aqui!</div>'
    : pendentes.slice(0, 4).map((t) => `
        <div class="mini-row">
          <span class="mini-row-title">${escaparHTML(t.titulo)}</span>
          <span class="meta-tag">${formatarDataCurta(t.data_prevista)}</span>
        </div>
      `).join('');

  // 4. Mercado Atual
  const boxMercado = document.getElementById('cockpit-resumo-mercado');
  const compraAtiva = compras.find((c) => c.status === 'em_andamento');
  if (!compraAtiva) {
    boxMercado.innerHTML = `
      <div class="empty-state" style="padding:16px;">
        <span>Nenhuma compra aberta</span>
        <button type="button" class="btn btn-emerald btn-sm" onclick="navegarModulo('mercado'); abrirSheetCompra(false);">Iniciar Compra</button>
      </div>
    `;
  } else {
    const itensAtuais = itensCompra.filter((i) => i.compra_id === compraAtiva.id);
    const pegos = itensAtuais.filter((i) => i.comprado);
    const gasto = pegos.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
    boxMercado.innerHTML = `
      <div class="mini-row">
        <span class="mini-row-title">${escaparHTML(compraAtiva.local_mercado)}</span>
        <span class="meta-tag">${pegos.length}/${itensAtuais.length} itens</span>
      </div>
      <div class="mini-row">
        <span>No carrinho</span>
        <strong class="mono valor-sensivel">${formatarMoeda(gasto)}</strong>
      </div>
      <div class="mini-row">
        <span>Orçamento</span>
        <strong class="mono valor-sensivel">${formatarMoeda(compraAtiva.orcamento_limite)}</strong>
      </div>
    `;
  }

  // 5. Contas a Vencer / Pendentes
  const boxContas = document.getElementById('cockpit-contas-pendentes');
  const pendentesFin = lancamentosFin
    .filter((l) => l.tipo === 'despesa' && l.status !== 'pago')
    .slice(0, 4);
  boxContas.innerHTML = pendentesFin.length === 0
    ? '<div class="empty-state" style="padding:18px;">Nenhuma despesa pendente.</div>'
    : pendentesFin.map((l) => `
        <div class="mini-row">
          <span class="mini-row-title">${escaparHTML(l.descricao)}</span>
          <strong class="mono valor-sensivel" style="color:var(--amber);">${formatarMoeda(l.valor)}</strong>
        </div>
      `).join('');
}

// =========================================================
// MÓDULO 1: TAREFAS
// =========================================================
function atualizarBadgesTarefas() {
  const pendentes = tarefas.filter((t) => !t.concluida);
  const concluidas = tarefas.filter((t) => t.concluida);
  const hoje = hojeLocalISO();
  const atrasadas = pendentes.filter((t) => t.data_prevista < hoje);

  document.getElementById('badge-rail-tarefas').textContent = pendentes.length;
  document.getElementById('seg-count-afazeres').textContent = pendentes.length;
  document.getElementById('seg-count-concluidos').textContent = concluidas.length;

  const chipAtr = document.getElementById('chip-atrasadas');
  if (atrasadas.length > 0) {
    chipAtr.classList.remove('oculto');
    chipAtr.textContent = `Atrasadas (${atrasadas.length})`;
  } else {
    chipAtr.classList.add('oculto');
    if (filtroStatusAfazeres === 'atrasadas') {
      filtroStatusAfazeres = 'todos';
      document.querySelectorAll('#filtros-status-afazeres .filter-pill').forEach((b) => {
        b.classList.toggle('active', b.dataset.status === 'todos');
      });
    }
  }
}

function renderizarPlacarSemanal() {
  const strip = document.getElementById('placar-semanal-strip');
  const ativos = placarSemanal.filter((p) => p.total_pontos > 0 || p.total_concluidas > 0);
  if (ativos.length === 0) {
    strip.innerHTML = '<span style="font-size:0.8rem;color:var(--text-secondary);">Placar semanal (7 dias): sem entregas ainda</span>';
    return;
  }
  strip.innerHTML = ativos.map((p, idx) => `
    <span class="placar-chip">
      <span class="dot-cor" style="background:${p.cor}"></span>
      <span>${idx === 0 ? '🏆 ' : ''}${escaparHTML(p.nome)}: <strong>${p.total_pontos} pts</strong> (${p.total_concluidas})</span>
    </span>
  `).join('');
}

function renderizarFiltrosAfazeres() {
  const pendentes = tarefas.filter((t) => !t.concluida);
  const elPessoas = document.getElementById('filtros-pessoas-afazeres');
  elPessoas.innerHTML = `
    <button type="button" class="filter-pill ${filtroPessoaAfazeres === 'todos' ? 'active' : ''}" onclick="selecionarPessoaAfazeres('todos')">
      <span>Todos (${pendentes.length})</span>
    </button>
  ` + membros.map((m) => {
    const qtd = pendentes.filter((t) => String(t.membro_id) === String(m.id)).length;
    const inicial = (m.nome.trim().charAt(0) || '?').toUpperCase();
    return `
      <button type="button" class="filter-pill ${filtroPessoaAfazeres === String(m.id) ? 'active' : ''}" onclick="selecionarPessoaAfazeres('${m.id}')">
        <span class="pill-avatar" style="background:${m.cor}">${escaparHTML(inicial)}</span>
        <span>${escaparHTML(m.nome)} (${qtd})</span>
      </button>
    `;
  }).join('');

  const elCats = document.getElementById('filtros-categorias-afazeres');
  elCats.innerHTML = `
    <button type="button" class="filter-pill ${filtroCatAfazeres === 'todas' ? 'active' : ''}" onclick="selecionarCatAfazeres('todas')">
      <span>Todos os cômodos</span>
    </button>
  ` + categorias.map((c) => `
    <button type="button" class="filter-pill ${filtroCatAfazeres === String(c.id) ? 'active' : ''}" onclick="selecionarCatAfazeres('${c.id}')">
      <span>${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</span>
    </button>
  `).join('');
}

function selecionarPessoaAfazeres(id) {
  filtroPessoaAfazeres = id;
  renderizarFiltrosAfazeres();
  renderizarAfazeres();
}

function selecionarCatAfazeres(id) {
  filtroCatAfazeres = id;
  renderizarFiltrosAfazeres();
  renderizarAfazeres();
}

// Modal de Tarefa (Criar / Editar)
function abrirSheetTarefa(tarefaExistente = null) {
  editandoTarefaId = tarefaExistente ? tarefaExistente.id : null;
  preencherSelectsComuns();
  document.querySelectorAll('#picker-dias-semana .weekday-btn').forEach((b) => b.classList.remove('active'));

  if (tarefaExistente) {
    document.getElementById('titulo-sheet-tarefa').textContent = 'Editar Tarefa';
    document.getElementById('input-titulo').value = tarefaExistente.titulo;
    document.getElementById('select-membro').value = tarefaExistente.membro_id ? String(tarefaExistente.membro_id) : '';
    document.getElementById('select-categoria').value = tarefaExistente.categoria_id ? String(tarefaExistente.categoria_id) : '';
    document.getElementById('input-data').value = tarefaExistente.data_prevista;
    document.getElementById('select-turno').value = tarefaExistente.turno || 'Qualquer hora';
    document.getElementById('select-pontos').value = String(tarefaExistente.pontos || 1);
    document.getElementById('select-recorrencia').value = tarefaExistente.recorrencia || 'unica';
    document.getElementById('check-rodizio').checked = Boolean(tarefaExistente.rodizio);
    document.getElementById('input-observacoes').value = tarefaExistente.observacoes || '';

    if (Array.isArray(tarefaExistente.dias_semana)) {
      tarefaExistente.dias_semana.forEach((d) => {
        const btn = document.querySelector(`#picker-dias-semana .weekday-btn[data-dia="${d}"]`);
        if (btn) btn.classList.add('active');
      });
    }
  } else {
    document.getElementById('titulo-sheet-tarefa').textContent = 'Nova Tarefa';
    document.getElementById('input-titulo').value = '';
    if (membroLogado) document.getElementById('select-membro').value = String(membroLogado.id);
    document.getElementById('select-categoria').value = '';
    document.getElementById('input-data').value = hojeLocalISO();
    document.getElementById('select-turno').value = 'Qualquer hora';
    document.getElementById('select-pontos').value = '1';
    document.getElementById('select-recorrencia').value = 'unica';
    document.getElementById('check-rodizio').checked = false;
    document.getElementById('input-observacoes').value = '';
  }

  alternarBoxDiasSemana();
  abrirSheetPorId('sheet-tarefa');
  setTimeout(() => document.getElementById('input-titulo').focus(), 80);
}

function alternarBoxDiasSemana() {
  const rec = document.getElementById('select-recorrencia').value;
  document.getElementById('box-dias-semana').classList.toggle('oculto', rec !== 'dias_semana');
}

document.getElementById('select-recorrencia').addEventListener('change', alternarBoxDiasSemana);

document.querySelectorAll('#picker-dias-semana .weekday-btn').forEach((btn) => {
  btn.addEventListener('click', () => btn.classList.toggle('active'));
});

document.getElementById('form-tarefa').addEventListener('submit', async (e) => {
  e.preventDefault();
  const titulo = document.getElementById('input-titulo').value.trim();
  const membro_id = document.getElementById('select-membro').value ? Number(document.getElementById('select-membro').value) : null;
  const categoria_id = document.getElementById('select-categoria').value ? Number(document.getElementById('select-categoria').value) : null;
  const data_prevista = document.getElementById('input-data').value;
  const turno = document.getElementById('select-turno').value;
  const pontos = Number(document.getElementById('select-pontos').value) || 1;
  const recorrencia = document.getElementById('select-recorrencia').value;
  const rodizio = document.getElementById('check-rodizio').checked;
  const observacoes = document.getElementById('input-observacoes').value.trim() || null;

  let dias_semana = null;
  if (recorrencia === 'dias_semana') {
    dias_semana = [...document.querySelectorAll('#picker-dias-semana .weekday-btn.active')].map((b) => Number(b.dataset.dia));
    if (dias_semana.length === 0) {
      mostrarToast('Selecione pelo menos um dia da semana.', 'erro');
      return;
    }
  }

  if (!membro_id) {
    mostrarToast('Cadastre um morador em Ajustes primeiro.', 'erro');
    return;
  }

  const btn = document.getElementById('btn-submit-tarefa');
  btn.disabled = true;

  try {
    const payload = {
      titulo,
      membro_id,
      categoria_id,
      data_prevista,
      turno,
      pontos,
      recorrencia,
      dias_semana,
      rodizio,
      observacoes,
    };

    if (editandoTarefaId) {
      const { error } = await db.from('tarefas').update(payload).eq('id', editandoTarefaId);
      if (error) throw error;
      mostrarToast('✏️ Tarefa atualizada!');
    } else {
      const { error } = await db.from('tarefas').insert([payload]);
      if (error) throw error;
      mostrarToast('✅ Tarefa criada!');
    }

    editandoTarefaId = null;
    fecharSheets();
    await carregarTarefas();
  } catch (err) {
    mostrarToast('Erro ao salvar tarefa: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

function calcularProximaOcorrencia(tarefa) {
  const hoje = hojeLocalISO();
  const baseISO = tarefa.data_prevista < hoje ? hoje : tarefa.data_prevista;
  const [ano, mes, dia] = baseISO.split('-').map(Number);
  const dt = new Date(ano, mes - 1, dia);

  if (tarefa.recorrencia === 'diaria') {
    dt.setDate(dt.getDate() + 1);
  } else if (tarefa.recorrencia === 'semanal') {
    dt.setDate(dt.getDate() + 7);
  } else if (tarefa.recorrencia === 'quinzenal') {
    dt.setDate(dt.getDate() + 14);
  } else if (tarefa.recorrencia === 'mensal') {
    dt.setMonth(dt.getMonth() + 1);
  } else if (tarefa.recorrencia === 'dias_semana' && Array.isArray(tarefa.dias_semana) && tarefa.dias_semana.length > 0) {
    for (let i = 1; i <= 7; i++) {
      const cand = new Date(ano, mes - 1, dia + i);
      if (tarefa.dias_semana.includes(cand.getDay())) {
        return cand.toLocaleDateString('en-CA');
      }
    }
  }
  return dt.toLocaleDateString('en-CA');
}

function calcularProximoMembroRodizio(atualId) {
  if (!membros.length) return atualId;
  const idx = membros.findIndex((m) => String(m.id) === String(atualId));
  if (idx === -1) return membros[0].id;
  return membros[(idx + 1) % membros.length].id;
}

async function alternarStatusTarefa(id) {
  const tarefa = tarefas.find((t) => t.id === id);
  if (!tarefa) return;

  const marcandoFeita = !tarefa.concluida;
  const quemConcluiuId = marcandoFeita
    ? (membroLogado ? membroLogado.id : (tarefa.membro_id || (membros[0] ? membros[0].id : null)))
    : null;

  const { error } = await db.from('tarefas').update({
    concluida: marcandoFeita,
    concluida_em: marcandoFeita ? new Date().toISOString() : null,
    concluida_por: quemConcluiuId,
  }).eq('id', id);

  if (error) {
    mostrarToast('Erro ao atualizar tarefa: ' + error.message, 'erro');
    return;
  }

  if (marcandoFeita && tarefa.recorrencia && tarefa.recorrencia !== 'unica' && !tarefa.recorrencia_gerada) {
    const proximaData = calcularProximaOcorrencia(tarefa);
    const proximoMembro = tarefa.rodizio ? calcularProximoMembroRodizio(tarefa.membro_id) : tarefa.membro_id;

    const { data: novaT, error: errRec } = await db.from('tarefas').insert([{
      titulo: tarefa.titulo,
      membro_id: proximoMembro,
      categoria_id: tarefa.categoria_id,
      data_prevista: proximaData,
      turno: tarefa.turno,
      recorrencia: tarefa.recorrencia,
      dias_semana: tarefa.dias_semana,
      rodizio: tarefa.rodizio,
      pontos: tarefa.pontos || 1,
      observacoes: tarefa.observacoes || null,
    }]).select().single();

    if (!errRec && novaT) {
      await db.from('tarefas').update({ recorrencia_gerada: true }).eq('id', id);
      if (tarefa.subtarefas && tarefa.subtarefas.length > 0) {
        const copias = tarefa.subtarefas.map((s) => ({
          tarefa_id: novaT.id,
          titulo: s.titulo,
          feita: false,
        }));
        await db.from('subtarefas').insert(copias);
      }
      mostrarToast('🔁 Concluída! Próxima ocorrência criada.');
    }
  } else {
    mostrarToast(marcandoFeita ? '🎉 Tarefa concluída!' : '↩️ Tarefa reaberta.');
  }

  await carregarTarefas();
}

function abrirTrocaRapida(e, tarefaId) {
  e.stopPropagation();
  trocaRapidaTarefaId = trocaRapidaTarefaId === tarefaId ? null : tarefaId;
  renderizarAfazeres();
}

async function reatribuirTarefa(tarefaId, novoMembroId) {
  trocaRapidaTarefaId = null;
  const { error } = await db.from('tarefas').update({ membro_id: novoMembroId }).eq('id', tarefaId);
  if (error) {
    mostrarToast('Erro ao trocar responsável: ' + error.message, 'erro');
    return;
  }
  mostrarToast('👤 Responsável atualizado!');
  await carregarTarefas();
}

function alternarCaixaSubtarefa(tarefaId) {
  if (caixasSubAberta.has(tarefaId)) caixasSubAberta.delete(tarefaId);
  else caixasSubAberta.add(tarefaId);
  renderizarAfazeres();
}

async function adicionarSubtarefa(e, tarefaId) {
  e.preventDefault();
  const input = document.getElementById(`input-sub-${tarefaId}`);
  const titulo = input.value.trim();
  if (!titulo) return;
  input.disabled = true;
  const { error } = await db.from('subtarefas').insert([{ tarefa_id: tarefaId, titulo }]);
  if (error) {
    mostrarToast('Erro ao adicionar etapa: ' + error.message, 'erro');
    input.disabled = false;
    return;
  }
  caixasSubAberta.add(tarefaId);
  await carregarTarefas();
}

async function alternarSubtarefa(subId, feitaAtual) {
  const { error } = await db.from('subtarefas').update({ feita: !feitaAtual }).eq('id', subId);
  if (error) {
    mostrarToast('Erro ao atualizar etapa: ' + error.message, 'erro');
    return;
  }
  await carregarTarefas();
}

async function excluirSubtarefa(subId) {
  const { error } = await db.from('subtarefas').delete().eq('id', subId);
  if (error) {
    mostrarToast('Erro ao remover etapa: ' + error.message, 'erro');
    return;
  }
  await carregarTarefas();
}

async function excluirTarefa(id) {
  if (!confirm('Excluir esta tarefa?')) return;
  const { error } = await db.from('tarefas').delete().eq('id', id);
  if (error) {
    mostrarToast('Erro ao excluir tarefa: ' + error.message, 'erro');
    return;
  }
  mostrarToast('🗑️ Tarefa removida.');
  await carregarTarefas();
}

function renderizarAfazeres() {
  const hoje = hojeLocalISO();
  const container = document.getElementById('lista-afazeres');

  const filtradas = tarefas.filter((t) => {
    if (t.concluida) return false;
    if (filtroStatusAfazeres === 'hoje' && t.data_prevista !== hoje) return false;
    if (filtroStatusAfazeres === 'atrasadas' && !(t.data_prevista < hoje)) return false;
    if (filtroPessoaAfazeres !== 'todos' && String(t.membro_id) !== filtroPessoaAfazeres) return false;
    if (filtroCatAfazeres !== 'todas' && String(t.categoria_id) !== filtroCatAfazeres) return false;
    if (buscaAfazeres) {
      const alvo = `${t.titulo} ${t.observacoes || ''}`.toLowerCase();
      if (!alvo.includes(buscaAfazeres)) return false;
    }
    return true;
  });

  if (filtradas.length === 0) {
    container.innerHTML = `
      <div class="card empty-state">
        <strong>Nenhuma tarefa encontrada</strong>
        <span>Ajuste os filtros ou crie uma nova tarefa.</span>
      </div>
    `;
    return;
  }

  container.innerHTML = filtradas.map((t) => {
    const atrasada = t.data_prevista < hoje;
    const respNome = t.responsavel ? escaparHTML(t.responsavel.nome) : 'Sem dono';
    const respCor = t.responsavel ? t.responsavel.cor : '#64748b';
    const subs = t.subtarefas || [];
    const subsFeitas = subs.filter((s) => s.feita).length;
    const mostrarSub = subs.length > 0 || caixasSubAberta.has(t.id);

    const swapBar = trocaRapidaTarefaId === t.id ? `
      <div class="quick-swap-bar">
        <span style="font-size:0.76rem;font-weight:700;color:var(--text-secondary);">Passar para:</span>
        ${membros.map((m) => `
          <button type="button" class="btn btn-soft btn-sm" onclick="reatribuirTarefa(${t.id}, ${m.id})">
            <span class="dot-cor" style="background:${m.cor}"></span> ${escaparHTML(m.nome)}
          </button>
        `).join('')}
      </div>
    ` : '';

    const subBox = mostrarSub ? `
      <div class="subtasks-box">
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;font-weight:700;color:var(--text-secondary);">
          <span>Checklist de etapas</span>
          <span class="mono">${subsFeitas}/${subs.length}</span>
        </div>
        ${subs.map((s) => `
          <div class="subtask-row ${s.feita ? 'feita' : ''}">
            <label>
              <input type="checkbox" ${s.feita ? 'checked' : ''} onchange="alternarSubtarefa(${s.id}, ${s.feita})" />
              <span>${escaparHTML(s.titulo)}</span>
            </label>
            <button type="button" class="action-mini-btn del" style="width:24px;height:24px;" onclick="excluirSubtarefa(${s.id})">×</button>
          </div>
        `).join('')}
        <form class="subtask-inline-form" onsubmit="adicionarSubtarefa(event, ${t.id})">
          <input type="text" id="input-sub-${t.id}" placeholder="Nova etapa..." required />
          <button type="submit" class="btn btn-soft btn-sm">+ Etapa</button>
        </form>
      </div>
    ` : '';

    return `
      <article class="task-card ${atrasada ? 'overdue' : ''}">
        <div class="task-main-row">
          <div class="task-left">
            <button type="button" class="check-round" onclick="alternarStatusTarefa(${t.id})" title="Concluir">
              <i data-lucide="check"></i>
            </button>
            <div class="task-body">
              <div class="task-title-line">
                <span class="task-title">${escaparHTML(t.titulo)}</span>
              </div>
              ${t.observacoes ? `<p class="task-notes">${escaparHTML(t.observacoes)}</p>` : ''}
              <div class="task-badges">
                <button type="button" class="assignee-pill" style="background:${respCor}" onclick="abrirTrocaRapida(event, ${t.id})">
                  ${respNome} ▾
                </button>
                ${t.categorias ? `<span class="meta-tag">${escaparHTML(t.categorias.icone)} ${escaparHTML(t.categorias.nome)}</span>` : ''}
                <span class="meta-tag" style="${atrasada ? 'color:var(--danger);border-color:rgba(239,68,68,0.35);' : ''}">
                  <i data-lucide="calendar"></i> ${formatarDataCurta(t.data_prevista)}${atrasada ? ' • Atrasada' : ''}
                </span>
                <span class="meta-tag">${escaparHTML(t.turno || 'Qualquer hora')}</span>
                <span class="meta-tag pts-tag">⭐ ${t.pontos || 1} pt</span>
                ${t.recorrencia && t.recorrencia !== 'unica' ? `<span class="meta-tag rec-tag">🔁 ${escaparHTML(t.recorrencia)}${t.rodizio ? ' • Rodízio' : ''}</span>` : ''}
              </div>
            </div>
          </div>

          <div class="task-actions">
            <button type="button" class="action-mini-btn" onclick="alternarCaixaSubtarefa(${t.id})" title="Etapas">
              <i data-lucide="list-checks"></i>${subs.length > 0 ? subs.length : ''}
            </button>
            <button type="button" class="action-mini-btn" onclick="abrirSheetTarefaPorId(${t.id})" title="Editar">
              <i data-lucide="pencil"></i>
            </button>
            <button type="button" class="action-mini-btn del" onclick="excluirTarefa(${t.id})" title="Excluir">
              <i data-lucide="trash-2"></i>
            </button>
          </div>
        </div>
        ${swapBar}
        ${subBox}
      </article>
    `;
  }).join('');

  atualizarIcones();
}

function abrirSheetTarefaPorId(id) {
  const t = tarefas.find((item) => item.id === id);
  if (t) abrirSheetTarefa(t);
}

// Filtros de Afazeres (busca e status)
document.getElementById('input-busca-afazeres').addEventListener('input', (e) => {
  buscaAfazeres = e.target.value.trim().toLowerCase();
  renderizarAfazeres();
});

document.querySelectorAll('#filtros-status-afazeres .filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filtros-status-afazeres .filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filtroStatusAfazeres = btn.dataset.status;
    renderizarAfazeres();
  });
});

// Visão Semana (7 dias)
async function moverDataTarefa(id, deltaDias) {
  const t = tarefas.find((item) => item.id === id);
  if (!t) return;
  const [ano, mes, dia] = t.data_prevista.split('-').map(Number);
  const dt = new Date(ano, mes - 1, dia + deltaDias);
  const novaData = dt.toLocaleDateString('en-CA');
  const { error } = await db.from('tarefas').update({ data_prevista: novaData }).eq('id', id);
  if (error) {
    mostrarToast('Erro ao reagendar: ' + error.message, 'erro');
    return;
  }
  mostrarToast(`📅 Movida para ${formatarDataCurta(novaData)}`);
  await carregarTarefas();
}

function renderizarSemana() {
  const hoje = hojeLocalISO();
  const [anoH, mesH, diaH] = hoje.split('-').map(Number);
  const base = new Date(anoH, mesH - 1, diaH + offsetSemana * 7);

  const dias = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    dias.push({
      iso: d.toLocaleDateString('en-CA'),
      nomeDia: DIAS_SEMANA_NOMES[d.getDay()],
      rotulo: `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`,
    });
  }

  document.getElementById('label-intervalo-semana').textContent =
    `${dias[0].rotulo} até ${dias[6].rotulo}`;

  const pendentes = tarefas.filter((t) => !t.concluida);
  const grid = document.getElementById('grid-agenda-semana');

  grid.innerHTML = dias.map((d) => {
    const doDia = pendentes.filter((t) => {
      if (d.iso === hoje) return t.data_prevista <= hoje;
      return t.data_prevista === d.iso;
    });

    return `
      <div class="agenda-day-col ${d.iso === hoje ? 'hoje' : ''}">
        <div class="agenda-day-header">
          <div>
            <strong>${d.nomeDia}</strong>
            <span style="font-size:0.78rem;color:var(--text-secondary);margin-left:4px;">${d.rotulo}</span>
          </div>
          <span class="seg-count mono">${doDia.length}</span>
        </div>
        ${doDia.length === 0
          ? '<span style="font-size:0.78rem;color:var(--text-tertiary);">Sem tarefas</span>'
          : doDia.map((t) => {
            const cor = t.responsavel ? t.responsavel.cor : '#6366f1';
            return `
              <div class="agenda-mini-task" style="border-left-color:${cor}">
                <strong>${escaparHTML(t.titulo)}</strong>
                <span style="font-size:0.72rem;color:var(--text-secondary);">${t.responsavel ? escaparHTML(t.responsavel.nome) : ''}</span>
                <div class="agenda-mini-actions">
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="action-mini-btn" style="width:26px;height:26px;" onclick="moverDataTarefa(${t.id}, -1)" title="Dia anterior">◀</button>
                    <button type="button" class="action-mini-btn" style="width:26px;height:26px;" onclick="moverDataTarefa(${t.id}, 1)" title="Próximo dia">▶</button>
                  </div>
                  <button type="button" class="btn btn-emerald btn-sm" style="padding:4px 8px;font-size:0.72rem;" onclick="alternarStatusTarefa(${t.id})">Feito</button>
                </div>
              </div>
            `;
          }).join('')
        }
      </div>
    `;
  }).join('');
}

document.getElementById('btn-semana-anterior').addEventListener('click', () => { offsetSemana--; renderizarSemana(); });
document.getElementById('btn-semana-proxima').addEventListener('click', () => { offsetSemana++; renderizarSemana(); });
document.getElementById('btn-semana-hoje').addEventListener('click', () => { offsetSemana = 0; renderizarSemana(); });

// Concluídos
function renderizarConcluidos() {
  const container = document.getElementById('lista-concluidos');
  const infoEl = document.getElementById('info-contagem-concluidos');
  const btnLimpar = document.getElementById('btn-limpar-feitas');
  const boxMais = document.getElementById('box-carregar-mais');

  const todas = tarefas
    .filter((t) => t.concluida)
    .sort((a, b) => {
      const da = a.concluida_em ? new Date(a.concluida_em).getTime() : 0;
      const dbTime = b.concluida_em ? new Date(b.concluida_em).getTime() : 0;
      return dbTime - da || b.id - a.id;
    });

  btnLimpar.classList.toggle('oculto', todas.length === 0);

  const temFiltro = buscaConcluidos !== '' || filtroCatConcluidos !== 'todas' || filtroPessoaConcluidos !== 'todos';
  const filtradas = todas.filter((t) => {
    if (buscaConcluidos && !t.titulo.toLowerCase().includes(buscaConcluidos)) return false;
    if (filtroCatConcluidos !== 'todas' && String(t.categoria_id) !== filtroCatConcluidos) return false;
    const autor = t.concluida_por || t.membro_id;
    if (filtroPessoaConcluidos !== 'todos' && String(autor) !== filtroPessoaConcluidos) return false;
    return true;
  });

  const exibidas = temFiltro ? filtradas : filtradas.slice(0, limiteConcluidos);

  if (todas.length === 0) {
    infoEl.textContent = 'Nenhuma tarefa concluída ainda';
    boxMais.classList.add('oculto');
    container.innerHTML = '<div class="card empty-state">As tarefas concluídas aparecerão aqui.</div>';
    return;
  }

  infoEl.textContent = temFiltro
    ? `${filtradas.length} tarefa(s) encontrada(s)`
    : `Mostrando ${exibidas.length} de ${filtradas.length}`;
  boxMais.classList.toggle('oculto', temFiltro || exibidas.length >= filtradas.length);

  container.innerHTML = exibidas.map((t) => {
    const exec = t.quem_concluiu || t.responsavel;
    return `
      <article class="task-card done">
        <div class="task-main-row">
          <div class="task-left">
            <button type="button" class="check-round checked" onclick="alternarStatusTarefa(${t.id})" title="Reabrir">
              <i data-lucide="check"></i>
            </button>
            <div class="task-body">
              <span class="task-title">${escaparHTML(t.titulo)}</span>
              <div class="task-badges">
                ${exec ? `<span class="meta-tag">✅ ${escaparHTML(exec.nome)}</span>` : ''}
                ${t.categorias ? `<span class="meta-tag">${escaparHTML(t.categorias.icone)} ${escaparHTML(t.categorias.nome)}</span>` : ''}
                <span class="meta-tag pts-tag">⭐ ${t.pontos || 1} pt</span>
                <span class="meta-tag">🕒 ${formatarDataHoraConclusao(t.concluida_em)}</span>
              </div>
            </div>
          </div>
          <button type="button" class="action-mini-btn del" onclick="excluirTarefa(${t.id})">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </article>
    `;
  }).join('');

  atualizarIcones();
}

document.getElementById('btn-carregar-mais').addEventListener('click', () => {
  limiteConcluidos += 10;
  renderizarConcluidos();
});

document.getElementById('btn-limpar-feitas').addEventListener('click', async () => {
  const qtd = tarefas.filter((t) => t.concluida).length;
  if (!qtd || !confirm(`Apagar ${qtd} tarefa(s) concluída(s)?`)) return;
  const { error } = await db.from('tarefas').delete().eq('concluida', true);
  if (error) {
    mostrarToast('Erro ao limpar: ' + error.message, 'erro');
    return;
  }
  mostrarToast('🧹 Histórico limpo.');
  await carregarTarefas();
});

// Filtros de Concluídos
document.getElementById('input-busca-concluidos').addEventListener('input', (e) => {
  buscaConcluidos = e.target.value.trim().toLowerCase();
  renderizarConcluidos();
});
document.getElementById('filtro-cat-concluidos').addEventListener('change', (e) => {
  filtroCatConcluidos = e.target.value;
  renderizarConcluidos();
});
document.getElementById('filtro-pessoa-concluidos').addEventListener('change', (e) => {
  filtroPessoaConcluidos = e.target.value;
  renderizarConcluidos();
});

// Estatísticas de Tarefas
function renderizarEstatisticasTarefas() {
  const hoje = hojeLocalISO();
  const total = tarefas.length;
  const concluidas = tarefas.filter((t) => t.concluida);
  const pendentes = tarefas.filter((t) => !t.concluida);
  const atrasadas = pendentes.filter((t) => t.data_prevista < hoje);
  const emDia = pendentes.filter((t) => !(t.data_prevista < hoje));
  const paraHoje = pendentes.filter((t) => t.data_prevista === hoje);

  const dias7 = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toLocaleDateString('en-CA');
    const [, m, dia] = iso.split('-');
    dias7.push({ iso, label: `${dia}/${m}`, qtd: 0 });
  }
  concluidas.forEach((t) => {
    if (!t.concluida_em) return;
    const iso = new Date(t.concluida_em).toLocaleDateString('en-CA');
    const achou = dias7.find((item) => item.iso === iso);
    if (achou) achou.qtd += 1;
  });

  const pct = total === 0 ? 0 : Math.round((concluidas.length / total) * 100);
  document.getElementById('kpi-pendentes').textContent = pendentes.length;
  document.getElementById('kpi-pendentes-sub').textContent = `${paraHoje.length} para hoje`;
  document.getElementById('kpi-concluidas').textContent = concluidas.length;
  document.getElementById('kpi-concluidas-sub').textContent = `${pct}% do total`;
  document.getElementById('kpi-atrasadas').textContent = atrasadas.length;
  document.getElementById('kpi-atrasadas-sub').textContent = atrasadas.length ? 'Requer atenção' : 'Tudo em dia';
  document.getElementById('kpi-semana').textContent = dias7.reduce((a, b) => a + b.qtd, 0);

  const boxComodos = document.getElementById('lista-progresso-comodos');
  const grupos = categorias.map((c) => {
    const items = tarefas.filter((t) => String(t.categoria_id) === String(c.id));
    return { nome: `${c.icone} ${c.nome}`, total: items.length, feitas: items.filter((t) => t.concluida).length };
  }).filter((g) => g.total > 0);

  boxComodos.innerHTML = grupos.length === 0
    ? '<span style="font-size:0.84rem;color:var(--text-secondary);">Sem dados por cômodo ainda.</span>'
    : grupos.map((g) => {
      const p = Math.round((g.feitas / g.total) * 100);
      return `
        <div class="budget-goal-row">
          <div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:700;">
            <span>${escaparHTML(g.nome)}</span>
            <span class="mono">${g.feitas}/${g.total} (${p}%)</span>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${p}%;background:var(--accent);"></div></div>
        </div>
      `;
    }).join('');

  if (typeof Chart === 'undefined') return;
  const escuro = document.body.classList.contains('dark');
  const corTexto = escuro ? '#94a3b8' : '#475569';
  const corGrade = escuro ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';

  destruirGrafico('status');
  graficos.status = new Chart(document.getElementById('chart-status').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: ['Concluídas', 'Em dia', 'Atrasadas'],
      datasets: [{
        data: [concluidas.length, emDia.length, atrasadas.length],
        backgroundColor: ['#10b981', '#6366f1', '#ef4444'],
        borderWidth: 0,
      }],
    },
    options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { position: 'bottom', labels: { color: corTexto } } } },
  });

  destruirGrafico('pessoas');
  graficos.pessoas = new Chart(document.getElementById('chart-pessoas').getContext('2d'), {
    type: 'bar',
    data: {
      labels: membros.map((m) => m.nome),
      datasets: [
        { label: 'Feitas', data: membros.map((m) => concluidas.filter((t) => String(t.concluida_por || t.membro_id) === String(m.id)).length), backgroundColor: '#10b981', borderRadius: 6 },
        { label: 'A fazer', data: membros.map((m) => pendentes.filter((t) => String(t.membro_id) === String(m.id)).length), backgroundColor: '#6366f1', borderRadius: 6 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { stacked: true, ticks: { color: corTexto }, grid: { display: false } },
        y: { stacked: true, beginAtZero: true, ticks: { color: corTexto, precision: 0 }, grid: { color: corGrade } },
      },
      plugins: { legend: { position: 'bottom', labels: { color: corTexto } } },
    },
  });

  destruirGrafico('semana');
  graficos.semana = new Chart(document.getElementById('chart-semana').getContext('2d'), {
    type: 'bar',
    data: {
      labels: dias7.map((d) => d.label),
      datasets: [{ label: 'Entregas', data: dias7.map((d) => d.qtd), backgroundColor: '#8b5cf6', borderRadius: 8 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: corTexto }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: corTexto, precision: 0 }, grid: { color: corGrade } },
      },
      plugins: { legend: { display: false } },
    },
  });
}

// =========================================================
// MÓDULO 2: MERCADO & COMPRAS
// =========================================================
function obterCompraAtiva() {
  return compras.find((c) => c.status === 'em_andamento') || null;
}

function atualizarBadgeMercado() {
  const ativa = obterCompraAtiva();
  if (!ativa) {
    document.getElementById('badge-rail-mercado').textContent = '0';
    return;
  }
  const pegos = itensCompra.filter((i) => i.compra_id === ativa.id && i.comprado).length;
  document.getElementById('badge-rail-mercado').textContent = pegos;
}

function abrirSheetCompra(modoEdicao = false) {
  if (modoEdicao) {
    const ativa = obterCompraAtiva();
    if (!ativa) return;
    editandoCompraId = ativa.id;
    document.getElementById('titulo-form-compra').textContent = 'Editar Orçamento da Compra';
    document.getElementById('input-compra-mercado').value = ativa.local_mercado;
    document.getElementById('input-compra-data').value = ativa.data;
    document.getElementById('input-compra-orcamento').value = ativa.orcamento_limite;
  } else {
    editandoCompraId = null;
    document.getElementById('titulo-form-compra').textContent = 'Iniciar Nova Compra';
    document.getElementById('input-compra-mercado').value = '';
    document.getElementById('input-compra-data').value = hojeLocalISO();
    document.getElementById('input-compra-orcamento').value = '';
  }
  abrirSheetPorId('sheet-compra');
}

document.getElementById('form-nova-compra').addEventListener('submit', async (e) => {
  e.preventDefault();
  const local_mercado = document.getElementById('input-compra-mercado').value.trim();
  const data = document.getElementById('input-compra-data').value;
  const orcamento_limite = Number(document.getElementById('input-compra-orcamento').value) || 0;

  const btn = document.getElementById('btn-submit-compra');
  btn.disabled = true;
  try {
    if (editandoCompraId) {
      const { error } = await db.from('compras').update({ local_mercado, data, orcamento_limite }).eq('id', editandoCompraId);
      if (error) throw error;
      mostrarToast('✅ Orçamento atualizado!');
    } else {
      if (obterCompraAtiva()) {
        throw new Error('Já existe uma compra em andamento. Finalize-a antes de iniciar outra.');
      }
      const { error } = await db.from('compras').insert([{ local_mercado, data, orcamento_limite, status: 'em_andamento' }]);
      if (error) throw error;
      mostrarToast(`🛒 Compra iniciada em ${local_mercado}!`);
    }
    fecharSheets();
    await carregarDadosMercado();
  } catch (err) {
    mostrarToast('Erro ao salvar compra: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

function atualizarDatalistProdutos() {
  document.getElementById('datalist-produtos').innerHTML = produtos
    .map((p) => `<option value="${escaparHTML(p.nome)}">${escaparHTML(p.corredor)} • Ref: ${formatarMoeda(p.preco_referencia)}</option>`)
    .join('');
}

document.getElementById('input-item-nome').addEventListener('input', (e) => {
  const nome = e.target.value.trim().toLowerCase();
  const badge = document.getElementById('info-preco-referencia-form');
  const prod = produtos.find((p) => p.nome.toLowerCase() === nome);
  if (prod) {
    document.getElementById('select-item-corredor').value = prod.corredor;
    document.getElementById('select-item-unidade').value = prod.unidade;
    if (Number(prod.preco_referencia) > 0) {
      badge.classList.remove('oculto');
      badge.textContent = `Ref.: ${formatarMoeda(prod.preco_referencia)}${prod.ultimo_mercado ? ` (${prod.ultimo_mercado})` : ''}`;
      if (!document.getElementById('input-item-preco').value) {
        document.getElementById('input-item-preco').value = prod.preco_referencia;
      }
    } else {
      badge.classList.add('oculto');
    }
  } else {
    badge.classList.add('oculto');
  }
});

function comprimirImagemBase64(file, maxLargura = 640, qualidade = 0.68) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxLargura) {
          h = Math.round((h * maxLargura) / w);
          w = maxLargura;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.onerror = reject;
      img.src = ev.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

document.getElementById('input-item-foto').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) {
    fotoBase64Atual = null;
    document.getElementById('label-foto-status').textContent = 'Anexar';
    return;
  }
  try {
    fotoBase64Atual = await comprimirImagemBase64(file);
    document.getElementById('label-foto-status').textContent = 'Pronta ✅';
  } catch {
    fotoBase64Atual = null;
    mostrarToast('Não foi possível ler a imagem.', 'erro');
  }
});

document.getElementById('form-item-compra').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ativa = obterCompraAtiva();
  if (!ativa) return;

  const nome_item = document.getElementById('input-item-nome').value.trim();
  const quantidade = Number(document.getElementById('input-item-qtd').value) || 1;
  const unidade = document.getElementById('select-item-unidade').value;
  const preco_pago = Number(document.getElementById('input-item-preco').value) || 0;
  const corredor = document.getElementById('select-item-corredor').value;
  const comprado = document.getElementById('check-item-comprado').checked;

  const prodBase = produtos.find((p) => p.nome.toLowerCase() === nome_item.toLowerCase());
  const produto_id = prodBase ? prodBase.id : null;
  const preco_anterior = prodBase && Number(prodBase.preco_referencia) > 0 ? Number(prodBase.preco_referencia) : null;

  const btn = document.getElementById('btn-submit-item');
  btn.disabled = true;
  try {
    const { error } = await db.from('itens_compra').insert([{
      compra_id: ativa.id,
      produto_id,
      nome_item,
      corredor,
      unidade,
      quantidade,
      preco_pago,
      preco_anterior,
      comprado,
      foto_etiqueta: fotoBase64Atual,
    }]);
    if (error) throw error;

    document.getElementById('input-item-nome').value = '';
    document.getElementById('input-item-qtd').value = '1';
    document.getElementById('input-item-preco').value = '';
    document.getElementById('check-item-comprado').checked = false;
    document.getElementById('input-item-foto').value = '';
    document.getElementById('label-foto-status').textContent = 'Anexar';
    document.getElementById('info-preco-referencia-form').classList.add('oculto');
    fotoBase64Atual = null;

    mostrarToast(`🛒 ${nome_item} adicionado!`);
    await carregarDadosMercado();
  } catch (err) {
    mostrarToast('Erro ao adicionar item: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('btn-importar-recorrentes').addEventListener('click', async () => {
  const ativa = obterCompraAtiva();
  if (!ativa) return;
  const recorrentes = produtos.filter((p) => p.recorrente);
  if (!recorrentes.length) {
    mostrarToast('Nenhum produto recorrente marcado no catálogo.', 'erro');
    return;
  }
  const atuais = itensCompra.filter((i) => i.compra_id === ativa.id);
  const novos = recorrentes.filter((p) => !atuais.some((i) => i.nome_item.toLowerCase() === p.nome.toLowerCase()));
  if (!novos.length) {
    mostrarToast('Todos os itens recorrentes já estão na lista.');
    return;
  }
  const payload = novos.map((p) => ({
    compra_id: ativa.id,
    produto_id: p.id,
    nome_item: p.nome,
    corredor: p.corredor,
    unidade: p.unidade,
    quantidade: Number(p.estoque_minimo) > 0 ? Number(p.estoque_minimo) : 1,
    preco_pago: Number(p.preco_referencia) || 0,
    preco_anterior: Number(p.preco_referencia) > 0 ? Number(p.preco_referencia) : null,
    comprado: false,
  }));
  const { error } = await db.from('itens_compra').insert(payload);
  if (error) {
    mostrarToast('Erro ao importar: ' + error.message, 'erro');
    return;
  }
  mostrarToast(`🔁 ${novos.length} recorrente(s) adicionado(s)!`);
  await carregarDadosMercado();
});

async function alternarItemComprado(id, estado) {
  const { error } = await db.from('itens_compra').update({ comprado: !estado }).eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  await carregarDadosMercado();
}

async function ajustarQtdItem(id, delta) {
  const item = itensCompra.find((i) => i.id === id);
  if (!item) return;
  const novaQtd = Math.max(0.05, Number((Number(item.quantidade) + delta).toFixed(3)));
  await atualizarCampoItemCompra(id, 'quantidade', novaQtd);
}

async function atualizarCampoItemCompra(id, campo, valor) {
  const num = Number(valor);
  if (isNaN(num) || num < 0) return;
  const payload = { [campo]: num };
  const { error } = await db.from('itens_compra').update(payload).eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  await carregarDadosMercado();
}

async function excluirItemCompra(id) {
  const { error } = await db.from('itens_compra').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  await carregarDadosMercado();
}

function abrirModalFoto(itemId) {
  const item = itensCompra.find((i) => i.id === itemId);
  if (!item || !item.foto_etiqueta) return;
  document.getElementById('modal-foto-img').src = item.foto_etiqueta;
  document.getElementById('modal-foto-legenda').textContent = item.nome_item || 'Etiqueta';
  abrirSheetPorId('modal-foto');
}

document.getElementById('btn-concluir-compra').addEventListener('click', async () => {
  const ativa = obterCompraAtiva();
  if (!ativa) return;

  const itensDaCompra = itensCompra.filter((i) => i.compra_id === ativa.id);
  const pegos = itensDaCompra.filter((i) => i.comprado);
  const totalGasto = pegos.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);

  if (!confirm(
    `Finalizar compra em "${ativa.local_mercado}"?\n` +
    `Itens pegos: ${pegos.length}\n` +
    `Total: ${formatarMoeda(totalGasto)}`
  )) return;

  const btn = document.getElementById('btn-concluir-compra');
  btn.disabled = true;
  try {
    for (const item of pegos) {
      if (Number(item.preco_pago) <= 0) continue;
      const existente = item.produto_id
        ? produtos.find((p) => p.id === item.produto_id)
        : produtos.find((p) => p.nome.toLowerCase() === item.nome_item.toLowerCase());

      if (existente) {
        await db.from('produtos').update({
          preco_referencia: Number(item.preco_pago),
          ultimo_mercado: ativa.local_mercado,
        }).eq('id', existente.id);
      } else {
        await db.from('produtos').insert([{
          nome: item.nome_item,
          corredor: item.corredor,
          unidade: item.unidade,
          preco_referencia: Number(item.preco_pago),
          ultimo_mercado: ativa.local_mercado,
          estoque_minimo: 1,
          recorrente: false,
        }]);
      }
    }

    const { error } = await db.from('compras').update({
      status: 'concluida',
      concluida_em: new Date().toISOString(),
    }).eq('id', ativa.id);
    if (error) throw error;

    const lancarFin = totalGasto > 0 && confirm('Deseja lançar esse total como uma Despesa no módulo Financeiro?');
    if (lancarFin) {
      const catMercado = categoriasFin.find((c) => c.tipo === 'despesa' && c.nome.toLowerCase().includes('mercado'));
      const dataLanc = ativa.data || hojeLocalISO();
      const { error: errFin } = await db.from('lancamentos_financeiros').insert([{
        descricao: `Mercado — ${ativa.local_mercado}`,
        tipo: 'despesa',
        valor: Number(totalGasto.toFixed(2)),
        data_lancamento: dataLanc,
        mes_referencia: dataLanc.slice(0, 7),
        status: 'pago',
        categoria_id: catMercado ? catMercado.id : null,
        membro_id: membroLogado ? membroLogado.id : null,
        compra_id: ativa.id,
      }]);
      if (errFin) mostrarToast('Compra salva, mas erro ao lançar despesa: ' + errFin.message, 'erro');
      await carregarDadosFinanceiros();
    }

    mostrarToast('🎉 Compra finalizada!');
    await carregarDadosMercado();
    mudarSubAba('mercado', 'historico');
  } catch (err) {
    mostrarToast('Erro ao finalizar compra: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

function renderizarModuloMercado() {
  const ativa = obterCompraAtiva();
  atualizarBadgeMercado();

  if (!ativa) {
    document.getElementById('bloco-sem-compra').classList.remove('oculto');
    document.getElementById('bloco-compra-ativa').classList.add('oculto');
    return;
  }

  document.getElementById('bloco-sem-compra').classList.add('oculto');
  document.getElementById('bloco-compra-ativa').classList.remove('oculto');

  const itensDaCompra = itensCompra.filter((i) => i.compra_id === ativa.id);
  const pegos = itensDaCompra.filter((i) => i.comprado);
  const totalCarrinho = pegos.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
  const totalPrevisto = itensDaCompra.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
  const limite = Number(ativa.orcamento_limite) || 0;
  const saldo = limite - totalCarrinho;

  document.getElementById('compra-ativa-mercado').textContent = ativa.local_mercado;
  document.getElementById('compra-ativa-data').textContent = `${formatarDataBR(ativa.data)} • ${pegos.length} de ${itensDaCompra.length} no carrinho`;
  document.getElementById('orcamento-limite-val').textContent = formatarMoeda(limite);
  document.getElementById('orcamento-carrinho-val').textContent = formatarMoeda(totalCarrinho);
  document.getElementById('orcamento-lista-total-val').textContent = `Previsto lista: ${formatarMoeda(totalPrevisto)}`;

  const saldoEl = document.getElementById('orcamento-saldo-val');
  saldoEl.textContent = formatarMoeda(saldo);
  saldoEl.style.color = saldo < 0 ? 'var(--danger)' : 'var(--emerald)';

  const pct = limite > 0 ? Math.round((totalCarrinho / limite) * 100) : 0;
  document.getElementById('orcamento-pct-pill').textContent = `${pct}%`;
  const barra = document.getElementById('orcamento-barra-fill');
  barra.style.width = `${Math.min(pct, 100)}%`;

  const alerta = document.getElementById('alerta-orcamento-box');
  alerta.style.background = '';
  alerta.style.color = '';
  if (limite > 0 && pct >= 100) {
    barra.style.background = 'var(--danger)';
    alerta.className = 'login-feedback erro';
    alerta.textContent = `🚨 Orçamento excedido em ${formatarMoeda(Math.abs(saldo))}!`;
  } else if (limite > 0 && pct >= 80) {
    barra.style.background = 'var(--amber)';
    alerta.className = 'login-feedback';
    alerta.style.background = 'var(--amber-soft)';
    alerta.style.color = 'var(--amber)';
    alerta.textContent = `⚠️ Você já usou ${pct}% do orçamento (${formatarMoeda(saldo)} restantes).`;
  } else {
    barra.style.background = 'linear-gradient(90deg, #10b981, #34d399)';
    alerta.className = 'login-feedback oculto';
  }

  const corredoresPresentes = [...new Set(itensDaCompra.map((i) => i.corredor))];
  if (filtroCorredorMercado !== 'todos' && !corredoresPresentes.includes(filtroCorredorMercado)) {
    filtroCorredorMercado = 'todos';
  }
  document.getElementById('filtros-corredor-mercado').innerHTML =
    `<button type="button" class="filter-pill ${filtroCorredorMercado === 'todos' ? 'active' : ''}" data-corredor="todos">Todos (${itensDaCompra.length})</button>` +
    corredoresPresentes.map((c) => {
      const qtdC = itensDaCompra.filter((i) => i.corredor === c).length;
      return `<button type="button" class="filter-pill ${filtroCorredorMercado === c ? 'active' : ''}" data-corredor="${escaparHTML(c)}">${CORREDORES_ICONES[c] || '📦'} ${escaparHTML(c)} (${qtdC})</button>`;
    }).join('');

  document.querySelectorAll('#filtros-corredor-mercado .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => selecionarCorredorMercado(btn.dataset.corredor));
  });

  const filtrados = itensDaCompra.filter((i) => {
    if (filtroStatusMercado === 'pendentes' && i.comprado) return false;
    if (filtroStatusMercado === 'comprados' && !i.comprado) return false;
    if (filtroCorredorMercado !== 'todos' && i.corredor !== filtroCorredorMercado) return false;
    if (buscaMercado && !i.nome_item.toLowerCase().includes(buscaMercado)) return false;
    return true;
  });

  const listaEl = document.getElementById('lista-itens-mercado');
  if (!filtrados.length) {
    listaEl.innerHTML = '<div class="card empty-state">Nenhum item encontrado neste filtro.</div>';
    return;
  }

  const grupos = {};
  filtrados.forEach((it) => {
    const corr = it.corredor || 'Outros';
    if (!grupos[corr]) grupos[corr] = [];
    grupos[corr].push(it);
  });

  listaEl.innerHTML = Object.entries(grupos).map(([corredor, itensGrupo]) => {
    const subCorr = itensGrupo.reduce((acc, it) => acc + Number(it.quantidade) * Number(it.preco_pago), 0);
    return `
      <div class="corridor-card">
        <div class="corridor-head">
          <span>${CORREDORES_ICONES[corredor] || '📦'} ${escaparHTML(corredor)}</span>
          <span class="mono valor-sensivel">${formatarMoeda(subCorr)}</span>
        </div>
        ${itensGrupo.map((it) => {
          const subItem = Number(it.quantidade) * Number(it.preco_pago);
          const ant = Number(it.preco_anterior) || 0;
          const atual = Number(it.preco_pago) || 0;
          let deltaHTML = '';
          if (ant > 0 && atual > 0) {
            const diff = Math.round(((atual - ant) / ant) * 100);
            if (diff < 0) deltaHTML = `<span class="delta-badge down">📉 ${Math.abs(diff)}% menor</span>`;
            else if (diff > 0) deltaHTML = `<span class="delta-badge up">📈 +${diff}% maior</span>`;
            else deltaHTML = `<span class="delta-badge same">= ${formatarMoeda(ant)}</span>`;
          }

          return `
            <div class="market-row ${it.comprado ? 'comprado' : ''}">
              <div class="market-item-left">
                <button type="button" class="check-round ${it.comprado ? 'checked' : ''}" onclick="alternarItemComprado(${it.id}, ${it.comprado})">
                  <i data-lucide="check"></i>
                </button>
                <div>
                  <span class="market-item-title">${escaparHTML(it.nome_item)}</span>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center;">
                    <span class="meta-tag">${escaparHTML(it.unidade)}</span>
                    ${deltaHTML}
                  </div>
                </div>
              </div>

              <div class="market-controls">
                <div class="qty-stepper">
                  <button type="button" onclick="ajustarQtdItem(${it.id}, -1)">−</button>
                  <input type="number" step="0.001" min="0.001" value="${it.quantidade}" onchange="atualizarCampoItemCompra(${it.id}, 'quantidade', this.value)" />
                  <button type="button" onclick="ajustarQtdItem(${it.id}, 1)">+</button>
                </div>

                <input type="number" class="price-mini-input mono" step="0.01" min="0" value="${it.preco_pago}" onchange="atualizarCampoItemCompra(${it.id}, 'preco_pago', this.value)" title="Preço unitário" />

                <strong class="mono valor-sensivel" style="min-width:78px;text-align:right;">${formatarMoeda(subItem)}</strong>

                ${it.foto_etiqueta ? `<button type="button" class="action-mini-btn" onclick="abrirModalFoto(${it.id})"><i data-lucide="image"></i></button>` : ''}
                <button type="button" class="action-mini-btn del" onclick="excluirItemCompra(${it.id})"><i data-lucide="trash-2"></i></button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }).join('');

  atualizarIcones();
}

function selecionarCorredorMercado(corr) {
  filtroCorredorMercado = corr;
  renderizarModuloMercado();
}

document.getElementById('input-busca-mercado').addEventListener('input', (e) => {
  buscaMercado = e.target.value.trim().toLowerCase();
  renderizarModuloMercado();
});

document.querySelectorAll('#filtros-status-mercado .filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filtros-status-mercado .filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filtroStatusMercado = btn.dataset.status;
    renderizarModuloMercado();
  });
});

// Histórico & Comparação de Preços
function renderizarHistoricoMercado() {
  const concluidas = compras.filter((c) => c.status === 'concluida');
  const mesPrefixo = hojeLocalISO().slice(0, 7);
  let gastoMes = 0;
  let gastoGeral = 0;

  const listaComTotais = concluidas.map((c) => {
    const itens = itensCompra.filter((i) => i.compra_id === c.id && i.comprado);
    const total = itens.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
    gastoGeral += total;
    if (c.data && c.data.startsWith(mesPrefixo)) gastoMes += total;
    return { ...c, itens, total };
  });

  document.getElementById('kpi-mercado-mes').textContent = formatarMoeda(gastoMes);
  document.getElementById('kpi-mercado-compras').textContent = concluidas.length;
  document.getElementById('kpi-mercado-ticket').textContent = formatarMoeda(concluidas.length ? gastoGeral / concluidas.length : 0);

  const nomes = [...new Set(
    itensCompra.filter((i) => i.comprado && Number(i.preco_pago) > 0).map((i) => i.nome_item)
  )].sort((a, b) => a.localeCompare(b));

  const sel = document.getElementById('select-produto-comparacao');
  const ant = sel.value;
  sel.innerHTML = nomes.length === 0
    ? '<option value="">Finalize uma compra para comparar</option>'
    : nomes.map((n) => `<option value="${escaparHTML(n)}">${escaparHTML(n)}</option>`).join('');
  if (ant && nomes.includes(ant)) sel.value = ant;

  renderizarComparacaoProduto(sel.value);

  const histEl = document.getElementById('lista-compras-historico');
  if (!listaComTotais.length) {
    histEl.innerHTML = '<div class="empty-state">Nenhuma compra concluída ainda.</div>';
    return;
  }

  histEl.innerHTML = listaComTotais.map((c) => {
    const exp = comprasHistoricoExpandidas.has(c.id);
    return `
      <div class="card" style="padding:14px 16px;">
        <div class="card-header-row" style="margin-bottom:0;">
          <div>
            <strong>🏪 ${escaparHTML(c.local_mercado)}</strong>
            <p class="card-subtitle">${formatarDataBR(c.data)} • ${c.itens.length} itens</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong class="mono valor-sensivel">${formatarMoeda(c.total)}</strong>
            <button type="button" class="btn btn-soft btn-sm" onclick="alternarDetalheCompra(${c.id})">${exp ? 'Ocultar' : 'Itens'}</button>
            <button type="button" class="btn btn-soft btn-sm" onclick="repetirCompra(${c.id})">Repetir</button>
          </div>
        </div>
        ${exp ? `
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border-subtle);display:flex;flex-direction:column;gap:6px;">
            ${c.itens.map((it) => `
              <div style="display:flex;justify-content:space-between;font-size:0.84rem;">
                <span>${escaparHTML(it.nome_item)} (${formatarQtd(it.quantidade)} ${escaparHTML(it.unidade)} × ${formatarMoeda(it.preco_pago)})</span>
                <strong class="mono valor-sensivel">${formatarMoeda(Number(it.quantidade) * Number(it.preco_pago))}</strong>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function alternarDetalheCompra(id) {
  if (comprasHistoricoExpandidas.has(id)) comprasHistoricoExpandidas.delete(id);
  else comprasHistoricoExpandidas.add(id);
  renderizarHistoricoMercado();
}

async function repetirCompra(id) {
  if (obterCompraAtiva()) {
    mostrarToast('Já existe uma compra em andamento.', 'erro');
    mudarSubAba('mercado', 'carrinho');
    return;
  }
  const orig = compras.find((c) => c.id === id);
  if (!orig) return;
  const itensOrig = itensCompra.filter((i) => i.compra_id === id);
  const { data: nova, error } = await db.from('compras').insert([{
    local_mercado: orig.local_mercado,
    data: hojeLocalISO(),
    orcamento_limite: orig.orcamento_limite,
    status: 'em_andamento',
  }]).select().single();
  if (error || !nova) { mostrarToast('Erro ao repetir compra.', 'erro'); return; }

  if (itensOrig.length) {
    await db.from('itens_compra').insert(itensOrig.map((i) => {
      const prod = produtos.find((p) => p.nome.toLowerCase() === i.nome_item.toLowerCase());
      const ref = prod ? Number(prod.preco_referencia) : Number(i.preco_pago);
      return {
        compra_id: nova.id,
        produto_id: prod ? prod.id : i.produto_id,
        nome_item: i.nome_item,
        corredor: i.corredor,
        unidade: i.unidade,
        quantidade: i.quantidade,
        preco_pago: ref,
        preco_anterior: ref > 0 ? ref : null,
        comprado: false,
      };
    }));
  }
  mostrarToast('🔄 Nova lista criada!');
  await carregarDadosMercado();
  mudarSubAba('mercado', 'carrinho');
}

function renderizarComparacaoProduto(nomeProd) {
  const wrap = document.getElementById('tabela-comparacao-produto');
  if (!nomeProd) {
    wrap.innerHTML = '';
    destruirGrafico('precoProduto');
    return;
  }
  const regs = itensCompra
    .filter((i) => i.comprado && Number(i.preco_pago) > 0 && i.nome_item.toLowerCase() === nomeProd.toLowerCase())
    .map((i) => {
      const comp = compras.find((c) => c.id === i.compra_id);
      return {
        data: comp ? comp.data : hojeLocalISO(),
        mercado: comp ? comp.local_mercado : 'Mercado',
        preco: Number(i.preco_pago),
      };
    })
    .sort((a, b) => a.data.localeCompare(b.data));

  wrap.innerHTML = `
    <table class="clean-table">
      <thead><tr><th>Data</th><th>Mercado</th><th>Preço Unit.</th></tr></thead>
      <tbody>
        ${regs.map((r) => `
          <tr>
            <td>${formatarDataBR(r.data)}</td>
            <td><strong>${escaparHTML(r.mercado)}</strong></td>
            <td class="mono valor-sensivel"><strong>${formatarMoeda(r.preco)}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  if (typeof Chart === 'undefined') return;
  const escuro = document.body.classList.contains('dark');
  const corTexto = escuro ? '#94a3b8' : '#475569';
  destruirGrafico('precoProduto');
  graficos.precoProduto = new Chart(document.getElementById('chart-preco-produto').getContext('2d'), {
    type: 'line',
    data: {
      labels: regs.map((r) => `${formatarDataCurta(r.data)} • ${r.mercado}`),
      datasets: [{
        label: nomeProd,
        data: regs.map((r) => r.preco),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16,185,129,0.16)',
        fill: true,
        tension: 0.25,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: { x: { ticks: { color: corTexto } }, y: { ticks: { color: corTexto } } },
      plugins: { legend: { display: false } },
    },
  });
}

document.getElementById('select-produto-comparacao').addEventListener('change', (e) => {
  renderizarComparacaoProduto(e.target.value);
});

// Catálogo Base
document.getElementById('form-produto-catalogo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    nome: document.getElementById('input-prod-nome').value.trim(),
    corredor: document.getElementById('select-prod-corredor').value,
    unidade: document.getElementById('select-prod-unidade').value,
    preco_referencia: Number(document.getElementById('input-prod-preco').value) || 0,
    estoque_minimo: Number(document.getElementById('input-prod-estoque').value) || 1,
    ultimo_mercado: document.getElementById('input-prod-mercado').value.trim() || null,
    recorrente: document.getElementById('check-prod-recorrente').checked,
  };
  const btn = document.getElementById('btn-submit-produto');
  btn.disabled = true;
  try {
    if (editandoProdutoId) {
      const { error } = await db.from('produtos').update(payload).eq('id', editandoProdutoId);
      if (error) throw error;
      mostrarToast('✏️ Produto atualizado!');
    } else {
      const { error } = await db.from('produtos').insert([payload]);
      if (error) throw error;
      mostrarToast('📦 Produto salvo!');
    }
    resetarFormCatalogo();
    await carregarDadosMercado();
  } catch (err) {
    mostrarToast('Erro: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

function iniciarEdicaoProduto(id) {
  const p = produtos.find((item) => item.id === id);
  if (!p) return;
  editandoProdutoId = id;
  document.getElementById('input-prod-nome').value = p.nome;
  document.getElementById('select-prod-corredor').value = p.corredor;
  document.getElementById('select-prod-unidade').value = p.unidade;
  document.getElementById('input-prod-preco').value = p.preco_referencia;
  document.getElementById('input-prod-estoque').value = p.estoque_minimo;
  document.getElementById('input-prod-mercado').value = p.ultimo_mercado || '';
  document.getElementById('check-prod-recorrente').checked = Boolean(p.recorrente);
  document.getElementById('btn-submit-produto').textContent = 'Atualizar Produto';
  document.getElementById('btn-cancelar-prod').classList.remove('oculto');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetarFormCatalogo() {
  editandoProdutoId = null;
  document.getElementById('form-produto-catalogo').reset();
  document.getElementById('input-prod-preco').value = '0';
  document.getElementById('input-prod-estoque').value = '1';
  document.getElementById('btn-submit-produto').textContent = 'Salvar Produto';
  document.getElementById('btn-cancelar-prod').classList.add('oculto');
}

document.getElementById('btn-cancelar-prod').addEventListener('click', resetarFormCatalogo);

async function excluirProdutoCatalogo(id) {
  if (!confirm('Remover este produto do catálogo?')) return;
  const { error } = await db.from('produtos').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Removido.');
  await carregarDadosMercado();
}

async function enviarProdutoParaLista(id) {
  const ativa = obterCompraAtiva();
  if (!ativa) {
    mostrarToast('Abra uma compra em Carrinho & Lista primeiro.', 'erro');
    mudarSubAba('mercado', 'carrinho');
    return;
  }
  const p = produtos.find((item) => item.id === id);
  if (!p) return;
  const { error } = await db.from('itens_compra').insert([{
    compra_id: ativa.id,
    produto_id: p.id,
    nome_item: p.nome,
    corredor: p.corredor,
    unidade: p.unidade,
    quantidade: Number(p.estoque_minimo) > 0 ? Number(p.estoque_minimo) : 1,
    preco_pago: Number(p.preco_referencia) || 0,
    preco_anterior: Number(p.preco_referencia) > 0 ? Number(p.preco_referencia) : null,
    comprado: false,
  }]);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast(`🛒 ${p.nome} adicionado à lista!`);
  await carregarDadosMercado();
}

function renderizarCatalogoProdutos() {
  const filtrados = produtos.filter((p) => {
    if (filtroCorredorCatalogo !== 'todos' && p.corredor !== filtroCorredorCatalogo) return false;
    if (buscaCatalogo && !p.nome.toLowerCase().includes(buscaCatalogo)) return false;
    return true;
  });

  const el = document.getElementById('lista-produtos-catalogo');
  if (!filtrados.length) {
    el.innerHTML = '<div class="empty-state">Nenhum produto no catálogo.</div>';
    return;
  }

  el.innerHTML = filtrados.map((p) => `
    <div class="mini-row" style="padding:12px 14px;">
      <div>
        <strong>${escaparHTML(p.nome)}</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
          <span class="meta-tag">${CORREDORES_ICONES[p.corredor] || '📦'} ${escaparHTML(p.corredor)}</span>
          <span class="meta-tag mono valor-sensivel">Ref: ${formatarMoeda(p.preco_referencia)} / ${escaparHTML(p.unidade)}</span>
          ${p.recorrente ? '<span class="meta-tag rec-tag">🔁 Recorrente</span>' : ''}
        </div>
      </div>
      <div class="task-actions">
        <button type="button" class="btn btn-soft btn-sm" onclick="enviarProdutoParaLista(${p.id})">+ Lista</button>
        <button type="button" class="action-mini-btn" onclick="iniciarEdicaoProduto(${p.id})"><i data-lucide="pencil"></i></button>
        <button type="button" class="action-mini-btn del" onclick="excluirProdutoCatalogo(${p.id})"><i data-lucide="trash-2"></i></button>
      </div>
    </div>
  `).join('');

  atualizarIcones();
}

document.getElementById('input-busca-catalogo').addEventListener('input', (e) => {
  buscaCatalogo = e.target.value.trim().toLowerCase();
  renderizarCatalogoProdutos();
});
document.getElementById('filtro-corredor-catalogo').addEventListener('change', (e) => {
  filtroCorredorCatalogo = e.target.value;
  renderizarCatalogoProdutos();
});

// =========================================================
// MÓDULO 3: GESTÃO FINANCEIRA
// =========================================================
function atualizarLabelMesFinanceiro() {
  document.getElementById('fin-mes-label').textContent = formatarMesReferencia(mesFinanceiroAtual);
}

document.getElementById('btn-fin-mes-ant').addEventListener('click', () => {
  mesFinanceiroAtual = deslocarMes(mesFinanceiroAtual, -1);
  atualizarLabelMesFinanceiro();
  mudarSubAba('financas', subAbasAtuais.financas);
});

document.getElementById('btn-fin-mes-prox').addEventListener('click', () => {
  mesFinanceiroAtual = deslocarMes(mesFinanceiroAtual, 1);
  atualizarLabelMesFinanceiro();
  mudarSubAba('financas', subAbasAtuais.financas);
});

function preencherSelectsFinanceiros() {
  const contasAtivas = contasFin.filter((c) => c.ativa !== false);
  const optsContas = '<option value="">Sem conta vinculada</option>' +
    contasAtivas.map((c) => {
      const tag = c.tipo === 'cartao_credito' ? '💳 ' : c.tipo === 'carteira' ? '💵 ' : '🏦 ';
      return `<option value="${c.id}">${tag}${escaparHTML(c.nome)}</option>`;
    }).join('');

  document.getElementById('select-fin-conta').innerHTML = optsContas;
  document.getElementById('filtro-conta-fin').innerHTML = '<option value="todas">Todas as contas/cartões</option>' +
    contasAtivas.map((c) => `<option value="${c.id}">${escaparHTML(c.nome)}</option>`).join('');
  document.getElementById('filtro-conta-fin').value = filtroContaFin;

  const optsCats = '<option value="">Sem categoria</option>' +
    categoriasFin.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)} (${c.tipo === 'receita' ? 'Receita' : 'Despesa'})</option>`).join('');

  document.getElementById('select-fin-categoria').innerHTML = optsCats;
  document.getElementById('filtro-cat-fin').innerHTML = '<option value="todas">Todas as categorias</option>' +
    categoriasFin.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</option>`).join('');
  document.getElementById('filtro-cat-fin').value = filtroCatFin;

  document.getElementById('select-fin-membro').innerHTML = '<option value="">Casa (Geral)</option>' +
    membros.map((m) => `<option value="${m.id}">${escaparHTML(m.nome)}</option>`).join('');

  const catsDespesa = categoriasFin.filter((c) => c.tipo === 'despesa');
  document.getElementById('select-meta-categoria').innerHTML = catsDespesa.length === 0
    ? '<option value="">Nenhuma categoria de despesa</option>'
    : catsDespesa.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</option>`).join('');
}

// Modal de Lançamento (Receita / Despesa + Parcelas)
function abrirSheetLancamento(tipoPadrao = 'despesa', lancExistente = null) {
  preencherSelectsFinanceiros();

  if (lancExistente) {
    editandoLancamentoId = lancExistente.id;
    document.getElementById('titulo-sheet-lancamento').textContent = 'Editar Lançamento';
    document.getElementById('select-fin-tipo').value = lancExistente.tipo;
    document.getElementById('input-fin-valor').value = lancExistente.valor;
    document.getElementById('input-fin-descricao').value = lancExistente.descricao;
    document.getElementById('input-fin-data').value = lancExistente.data_lancamento;
    document.getElementById('select-fin-status').value = lancExistente.status || 'pago';
    document.getElementById('select-fin-conta').value = lancExistente.conta_id ? String(lancExistente.conta_id) : '';
    document.getElementById('select-fin-categoria').value = lancExistente.categoria_id ? String(lancExistente.categoria_id) : '';
    document.getElementById('select-fin-membro').value = lancExistente.membro_id ? String(lancExistente.membro_id) : '';
    document.getElementById('input-fin-parcelas').value = '1';
    document.getElementById('input-fin-parcelas').disabled = true;
    document.getElementById('input-fin-obs').value = lancExistente.observacoes || '';
  } else {
    editandoLancamentoId = null;
    document.getElementById('titulo-sheet-lancamento').textContent =
      tipoPadrao === 'receita' ? 'Nova Receita' : 'Nova Despesa';
    document.getElementById('select-fin-tipo').value = tipoPadrao;
    document.getElementById('input-fin-valor').value = '';
    document.getElementById('input-fin-descricao').value = '';
    const dataBase = mesFinanceiroAtual === hojeLocalISO().slice(0, 7)
      ? hojeLocalISO()
      : `${mesFinanceiroAtual}-01`;
    document.getElementById('input-fin-data').value = dataBase;
    document.getElementById('select-fin-status').value = 'pago';
    document.getElementById('select-fin-conta').value = '';
    document.getElementById('select-fin-categoria').value = '';
    document.getElementById('select-fin-membro').value = membroLogado ? String(membroLogado.id) : '';
    document.getElementById('input-fin-parcelas').value = '1';
    document.getElementById('input-fin-parcelas').disabled = false;
    document.getElementById('input-fin-obs').value = '';
  }

  abrirSheetPorId('sheet-lancamento');
  setTimeout(() => document.getElementById('input-fin-descricao').focus(), 80);
}

function abrirSheetLancamentoPorId(id) {
  const l = lancamentosFin.find((item) => item.id === id);
  if (l) abrirSheetLancamento(l.tipo, l);
}

document.getElementById('form-lancamento-fin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const tipo = document.getElementById('select-fin-tipo').value;
  const valor = Number(document.getElementById('input-fin-valor').value) || 0;
  const descricao = document.getElementById('input-fin-descricao').value.trim();
  const data_lancamento = document.getElementById('input-fin-data').value;
  const status = document.getElementById('select-fin-status').value;
  const conta_id = document.getElementById('select-fin-conta').value ? Number(document.getElementById('select-fin-conta').value) : null;
  const categoria_id = document.getElementById('select-fin-categoria').value ? Number(document.getElementById('select-fin-categoria').value) : null;
  const membro_id = document.getElementById('select-fin-membro').value ? Number(document.getElementById('select-fin-membro').value) : null;
  const parcelas = editandoLancamentoId ? 1 : Math.max(1, Math.min(48, Number(document.getElementById('input-fin-parcelas').value) || 1));
  const observacoes = document.getElementById('input-fin-obs').value.trim() || null;

  if (valor <= 0) {
    mostrarToast('Informe um valor maior que zero.', 'erro');
    return;
  }

  const btn = document.getElementById('btn-submit-fin');
  btn.disabled = true;

  try {
    if (editandoLancamentoId) {
      const mes_referencia = data_lancamento.slice(0, 7);
      const { error } = await db.from('lancamentos_financeiros').update({
        tipo,
        valor,
        descricao,
        data_lancamento,
        mes_referencia,
        status,
        conta_id,
        categoria_id,
        membro_id,
        observacoes,
      }).eq('id', editandoLancamentoId);
      if (error) throw error;
      mostrarToast('✏️ Lançamento atualizado!');
    } else if (parcelas > 1) {
      // Divide em centavos para a soma das parcelas bater exatamente com o total
      const totalCentavos = Math.round(valor * 100);
      const baseCentavos = Math.floor(totalCentavos / parcelas);
      const restoCentavos = totalCentavos - baseCentavos * parcelas;
      const [ano, mes, dia] = data_lancamento.split('-').map(Number);
      const linhas = [];
      for (let i = 0; i < parcelas; i++) {
        // Evita pular mês quando o dia não existe (ex.: 31 em fevereiro)
        const ultimoDiaMes = new Date(ano, mes + i, 0).getDate();
        const dtParc = new Date(ano, mes - 1 + i, Math.min(dia, ultimoDiaMes));
        const isoParc = dtParc.toLocaleDateString('en-CA');
        const centavosParcela = baseCentavos + (i === 0 ? restoCentavos : 0);
        linhas.push({
          tipo,
          valor: centavosParcela / 100,
          descricao: `${descricao} (${i + 1}/${parcelas})`,
          data_lancamento: isoParc,
          mes_referencia: isoParc.slice(0, 7),
          status: i === 0 ? status : 'pendente',
          conta_id,
          categoria_id,
          membro_id,
          parcela_atual: i + 1,
          total_parcelas: parcelas,
          observacoes,
        });
      }
      const { error } = await db.from('lancamentos_financeiros').insert(linhas);
      if (error) throw error;
      mostrarToast(`💳 ${parcelas} parcelas criadas!`);
    } else {
      const { error } = await db.from('lancamentos_financeiros').insert([{
        tipo,
        valor,
        descricao,
        data_lancamento,
        mes_referencia: data_lancamento.slice(0, 7),
        status,
        conta_id,
        categoria_id,
        membro_id,
        observacoes,
      }]);
      if (error) throw error;
      mostrarToast(tipo === 'receita' ? '💚 Receita salva!' : '💸 Despesa salva!');
    }

    editandoLancamentoId = null;
    fecharSheets();
    await carregarDadosFinanceiros();
  } catch (err) {
    mostrarToast('Erro ao salvar lançamento: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

async function alternarStatusLancamento(id) {
  const lanc = lancamentosFin.find((l) => l.id === id);
  if (!lanc) return;
  const novoStatus = lanc.status === 'pago' ? 'pendente' : 'pago';
  const { error } = await db.from('lancamentos_financeiros').update({ status: novoStatus }).eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast(novoStatus === 'pago' ? '✅ Marcado como pago!' : '⏳ Marcado como pendente.');
  await carregarDadosFinanceiros();
}

async function excluirLancamento(id) {
  if (!confirm('Excluir este lançamento financeiro?')) return;
  const { error } = await db.from('lancamentos_financeiros').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Lançamento excluído.');
  await carregarDadosFinanceiros();
}

function renderizarLinhaLancamento(l) {
  const cat = categoriasFin.find((c) => String(c.id) === String(l.categoria_id));
  const conta = contasFin.find((c) => String(c.id) === String(l.conta_id));
  const membro = membros.find((m) => String(m.id) === String(l.membro_id));
  const icone = cat ? cat.icone : (l.tipo === 'receita' ? '💚' : '💸');
  const sinal = l.tipo === 'receita' ? '+' : '−';
  const statusLabel = l.status === 'pago'
    ? (l.tipo === 'receita' ? 'Recebido' : 'Pago')
    : l.status === 'atrasado' ? 'Atrasado' : 'Pendente';

  return `
    <div class="tx-row">
      <div class="tx-left">
        <div class="tx-cat-icon">${escaparHTML(icone)}</div>
        <div class="tx-info">
          <span class="tx-title">${escaparHTML(l.descricao)}</span>
          <div class="tx-meta">
            <span>${formatarDataCurta(l.data_lancamento)}</span>
            ${cat ? `<span>• ${escaparHTML(cat.nome)}</span>` : ''}
            ${conta ? `<span>• ${escaparHTML(conta.nome)}</span>` : ''}
            ${membro ? `<span>• ${escaparHTML(membro.nome)}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="tx-right">
        <button type="button" class="status-pill-btn ${l.status}" onclick="alternarStatusLancamento(${l.id})" title="Alternar status">
          ${statusLabel}
        </button>
        <strong class="tx-amount ${l.tipo} mono valor-sensivel">${sinal} ${formatarMoeda(l.valor)}</strong>
        <button type="button" class="action-mini-btn" onclick="abrirSheetLancamentoPorId(${l.id})" title="Editar">
          <i data-lucide="pencil"></i>
        </button>
        <button type="button" class="action-mini-btn del" onclick="excluirLancamento(${l.id})" title="Excluir">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    </div>
  `;
}

function renderizarResumoFinanceiro() {
  atualizarLabelMesFinanceiro();
  const doMes = lancamentosFin.filter((l) => l.mes_referencia === mesFinanceiroAtual);

  const receitasTotal = doMes.filter((l) => l.tipo === 'receita').reduce((a, b) => a + Number(b.valor), 0);
  const receitasPagas = doMes.filter((l) => l.tipo === 'receita' && l.status === 'pago').reduce((a, b) => a + Number(b.valor), 0);

  const despesasTotal = doMes.filter((l) => l.tipo === 'despesa').reduce((a, b) => a + Number(b.valor), 0);
  const despesasPagas = doMes.filter((l) => l.tipo === 'despesa' && l.status === 'pago').reduce((a, b) => a + Number(b.valor), 0);

  const pendentesDesp = doMes.filter((l) => l.tipo === 'despesa' && l.status !== 'pago');
  const pendenteValor = pendentesDesp.reduce((a, b) => a + Number(b.valor), 0);
  const balanco = receitasTotal - despesasTotal;

  document.getElementById('fin-kpi-receitas').textContent = formatarMoeda(receitasTotal);
  document.getElementById('fin-kpi-receitas-sub').textContent = `${formatarMoeda(receitasPagas)} recebidas`;
  document.getElementById('fin-kpi-despesas').textContent = formatarMoeda(despesasTotal);
  document.getElementById('fin-kpi-despesas-sub').textContent = `${formatarMoeda(despesasPagas)} pagas`;

  const balEl = document.getElementById('fin-kpi-balanco');
  balEl.textContent = formatarMoeda(balanco);
  balEl.style.color = balanco >= 0 ? 'var(--emerald)' : 'var(--danger)';

  document.getElementById('fin-kpi-pendente').textContent = formatarMoeda(pendenteValor);
  document.getElementById('fin-kpi-pendente-sub').textContent = `${pendentesDesp.length} conta(s) em aberto`;

  document.getElementById('fin-ultimos-lancamentos').innerHTML = doMes.length === 0
    ? '<div class="empty-state">Nenhum lançamento neste mês.</div>'
    : doMes.slice(0, 6).map(renderizarLinhaLancamento).join('');

  if (typeof Chart !== 'undefined') {
    const escuro = document.body.classList.contains('dark');
    const corTexto = escuro ? '#94a3b8' : '#475569';
    const corGrade = escuro ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';

    // Gráfico 1: Despesas por Categoria
    const porCat = {};
    doMes.filter((l) => l.tipo === 'despesa').forEach((l) => {
      const cat = categoriasFin.find((c) => String(c.id) === String(l.categoria_id));
      const chave = cat ? `${cat.icone} ${cat.nome}` : '📦 Outros';
      porCat[chave] = (porCat[chave] || 0) + Number(l.valor);
    });
    const labelsCat = Object.keys(porCat);
    const valsCat = Object.values(porCat);

    destruirGrafico('finCategorias');
    graficos.finCategorias = new Chart(document.getElementById('chart-fin-categorias').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: labelsCat.length ? labelsCat : ['Sem despesas'],
        datasets: [{
          data: valsCat.length ? valsCat : [1],
          backgroundColor: ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#8b5cf6', '#64748b'],
          borderWidth: 0,
        }],
      },
      options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'right', labels: { color: corTexto, boxWidth: 12 } } } },
    });

    // Gráfico 2: Fluxo dos Últimos 6 Meses
    const meses6 = [];
    for (let i = -5; i <= 0; i++) {
      const ym = deslocarMes(mesFinanceiroAtual, i);
      const [, m] = ym.split('-');
      const rec = lancamentosFin.filter((l) => l.mes_referencia === ym && l.tipo === 'receita').reduce((a, b) => a + Number(b.valor), 0);
      const desp = lancamentosFin.filter((l) => l.mes_referencia === ym && l.tipo === 'despesa').reduce((a, b) => a + Number(b.valor), 0);
      meses6.push({ label: `${m}/${ym.slice(2, 4)}`, rec, desp });
    }

    destruirGrafico('finFluxo');
    graficos.finFluxo = new Chart(document.getElementById('chart-fin-fluxo').getContext('2d'), {
      type: 'bar',
      data: {
        labels: meses6.map((x) => x.label),
        datasets: [
          { label: 'Receitas', data: meses6.map((x) => x.rec), backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'Despesas', data: meses6.map((x) => x.desp), backgroundColor: '#ef4444', borderRadius: 6 },
        ],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: corTexto }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: corTexto }, grid: { color: corGrade } },
        },
        plugins: { legend: { position: 'bottom', labels: { color: corTexto } } },
      },
    });
  }

  atualizarIcones();
}

function renderizarLancamentosFinanceiros() {
  atualizarLabelMesFinanceiro();
  const filtrados = lancamentosFin.filter((l) => {
    if (l.mes_referencia !== mesFinanceiroAtual) return false;
    if (filtroTipoFin === 'receita' && l.tipo !== 'receita') return false;
    if (filtroTipoFin === 'despesa' && l.tipo !== 'despesa') return false;
    if (filtroTipoFin === 'pendente' && l.status === 'pago') return false;
    if (filtroContaFin !== 'todas' && String(l.conta_id) !== filtroContaFin) return false;
    if (filtroCatFin !== 'todas' && String(l.categoria_id) !== filtroCatFin) return false;
    if (buscaFin && !l.descricao.toLowerCase().includes(buscaFin)) return false;
    return true;
  });

  const el = document.getElementById('lista-lancamentos-fin');
  el.innerHTML = filtrados.length === 0
    ? '<div class="card empty-state">Nenhum lançamento encontrado com esses filtros.</div>'
    : filtrados.map(renderizarLinhaLancamento).join('');
  atualizarIcones();
}

document.querySelectorAll('#filtros-tipo-fin .filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filtros-tipo-fin .filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filtroTipoFin = btn.dataset.tipo;
    renderizarLancamentosFinanceiros();
  });
});
document.getElementById('input-busca-fin').addEventListener('input', (e) => {
  buscaFin = e.target.value.trim().toLowerCase();
  renderizarLancamentosFinanceiros();
});
document.getElementById('filtro-conta-fin').addEventListener('change', (e) => {
  filtroContaFin = e.target.value;
  renderizarLancamentosFinanceiros();
});
document.getElementById('filtro-cat-fin').addEventListener('change', (e) => {
  filtroCatFin = e.target.value;
  renderizarLancamentosFinanceiros();
});

// Contas & Cartões
function abrirSheetConta() {
  document.getElementById('form-conta-fin').reset();
  document.getElementById('select-conta-tipo').value = 'conta';
  alternarCamposConta();
  abrirSheetPorId('sheet-conta');
}

function alternarCamposConta() {
  const tipo = document.getElementById('select-conta-tipo').value;
  const isCartao = tipo === 'cartao_credito';
  document.getElementById('box-saldo-inicial').classList.toggle('oculto', isCartao);
  document.getElementById('box-limite-credito').classList.toggle('oculto', !isCartao);
  document.getElementById('box-dia-fechamento').classList.toggle('oculto', !isCartao);
  document.getElementById('box-dia-vencimento').classList.toggle('oculto', !isCartao);
}

document.getElementById('select-conta-tipo').addEventListener('change', alternarCamposConta);

document.getElementById('form-conta-fin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const tipo = document.getElementById('select-conta-tipo').value;
  const payload = {
    nome: document.getElementById('input-conta-nome').value.trim(),
    tipo,
    cor: document.getElementById('input-conta-cor').value,
    saldo_inicial: tipo === 'cartao_credito' ? 0 : (Number(document.getElementById('input-conta-saldo').value) || 0),
    limite_credito: tipo === 'cartao_credito' ? (Number(document.getElementById('input-conta-limite').value) || 0) : 0,
    dia_fechamento: tipo === 'cartao_credito' && document.getElementById('input-conta-fechamento').value
      ? Number(document.getElementById('input-conta-fechamento').value) : null,
    dia_vencimento: tipo === 'cartao_credito' && document.getElementById('input-conta-vencimento').value
      ? Number(document.getElementById('input-conta-vencimento').value) : null,
    ativa: true,
  };

  const { error } = await db.from('contas_financeiras').insert([payload]);
  if (error) {
    mostrarToast('Erro ao salvar conta: ' + error.message, 'erro');
    return;
  }
  fecharSheets();
  mostrarToast('🏦 Conta / Cartão salvo!');
  await carregarDadosFinanceiros();
});

async function excluirContaFin(id) {
  if (!confirm('Remover esta conta/cartão?')) return;
  const { error } = await db.from('contas_financeiras').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Removido.');
  await carregarDadosFinanceiros();
}

function renderizarContasFinanceiras() {
  const el = document.getElementById('lista-contas-fin');
  const ativas = contasFin.filter((c) => c.ativa !== false);
  if (!ativas.length) {
    el.innerHTML = '<div class="card empty-state">Nenhuma conta ou cartão cadastrado ainda.</div>';
    return;
  }

  el.innerHTML = ativas.map((c) => {
    if (c.tipo === 'cartao_credito') {
      const faturaAberta = lancamentosFin
        .filter((l) => String(l.conta_id) === String(c.id) && l.mes_referencia === mesFinanceiroAtual && l.tipo === 'despesa')
        .reduce((a, b) => a + Number(b.valor), 0);
      const limite = Number(c.limite_credito) || 0;
      const pct = limite > 0 ? Math.min(100, Math.round((faturaAberta / limite) * 100)) : 0;

      return `
        <div class="credit-card-visual">
          <div class="cc-top">
            <span class="cc-name">💳 ${escaparHTML(c.nome)}</span>
            <button type="button" class="action-mini-btn del" style="background:rgba(255,255,255,0.12);color:#fff;border:none;" onclick="excluirContaFin(${c.id})">×</button>
          </div>
          <div>
            <small style="opacity:0.75;font-size:0.72rem;">Fatura em ${formatarMesReferencia(mesFinanceiroAtual)}</small>
            <strong class="mono valor-sensivel" style="font-size:1.35rem;display:block;">${formatarMoeda(faturaAberta)}</strong>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:0.74rem;margin-bottom:5px;">
              <span>Limite: <span class="mono valor-sensivel">${formatarMoeda(limite)}</span></span>
              <span class="mono">${pct}%</span>
            </div>
            <div class="cc-limit-bar"><div class="cc-limit-fill" style="width:${pct}%;"></div></div>
          </div>
          <div class="cc-dates">
            ${c.dia_fechamento ? `Fecha dia ${c.dia_fechamento}` : ''}
            ${c.dia_fechamento && c.dia_vencimento ? ' • ' : ''}
            ${c.dia_vencimento ? `Vence dia ${c.dia_vencimento}` : ''}
          </div>
        </div>
      `;
    }

    const saldo = calcularSaldoConta(c);
    return `
      <div class="wallet-card" style="border-top-color:${c.cor || '#6366f1'};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:800;">${c.tipo === 'carteira' ? '💵' : '🏦'} ${escaparHTML(c.nome)}</span>
          <button type="button" class="action-mini-btn del" onclick="excluirContaFin(${c.id})"><i data-lucide="trash-2"></i></button>
        </div>
        <strong class="mono valor-sensivel" style="font-size:1.35rem;color:${saldo >= 0 ? 'var(--text-primary)' : 'var(--danger)'};">${formatarMoeda(saldo)}</strong>
        <span style="font-size:0.74rem;color:var(--text-secondary);">Saldo inicial: <span class="mono valor-sensivel">${formatarMoeda(c.saldo_inicial)}</span></span>
      </div>
    `;
  }).join('');
  atualizarIcones();
}

// Metas por Categoria
function abrirSheetMeta() {
  preencherSelectsFinanceiros();
  document.getElementById('form-meta-fin').reset();
  abrirSheetPorId('sheet-meta');
}

document.getElementById('form-meta-fin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const categoria_id = Number(document.getElementById('select-meta-categoria').value);
  const valor_meta = Number(document.getElementById('input-meta-valor').value) || 0;
  if (!categoria_id || valor_meta <= 0) return;

  const { error } = await db.from('metas_financeiras').upsert([{
    categoria_id,
    mes_referencia: mesFinanceiroAtual,
    valor_meta,
  }], { onConflict: 'categoria_id,mes_referencia' });

  if (error) {
    mostrarToast('Erro ao salvar meta: ' + error.message, 'erro');
    return;
  }
  fecharSheets();
  mostrarToast('🎯 Meta mensal salva!');
  await carregarDadosFinanceiros();
});

async function excluirMetaFin(id) {
  const { error } = await db.from('metas_financeiras').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Meta removida.');
  await carregarDadosFinanceiros();
}

function renderizarMetasFinanceiras() {
  const metasMes = metasFin.filter((m) => m.mes_referencia === mesFinanceiroAtual);
  const despesasMes = lancamentosFin.filter((l) => l.mes_referencia === mesFinanceiroAtual && l.tipo === 'despesa');
  const el = document.getElementById('lista-metas-fin');

  if (!metasMes.length) {
    el.innerHTML = '<div class="empty-state">Nenhuma meta definida para este mês. Clique em "Definir Meta".</div>';
    return;
  }

  el.innerHTML = metasMes.map((m) => {
    const cat = categoriasFin.find((c) => String(c.id) === String(m.categoria_id));
    const gasto = despesasMes
      .filter((l) => String(l.categoria_id) === String(m.categoria_id))
      .reduce((a, b) => a + Number(b.valor), 0);
    const teto = Number(m.valor_meta) || 1;
    const pct = Math.round((gasto / teto) * 100);
    const corBarra = pct >= 100 ? 'var(--danger)' : pct >= 80 ? 'var(--amber)' : 'var(--emerald)';

    return `
      <div class="budget-goal-row">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>${cat ? `${escaparHTML(cat.icone)} ${escaparHTML(cat.nome)}` : 'Categoria'}</strong>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="mono valor-sensivel" style="font-size:0.84rem;">${formatarMoeda(gasto)} / ${formatarMoeda(teto)} (${pct}%)</span>
            <button type="button" class="action-mini-btn del" style="width:26px;height:26px;" onclick="excluirMetaFin(${m.id})">×</button>
          </div>
        </div>
        <div class="progress-track">
          <div class="progress-fill" style="width:${Math.min(pct, 100)}%;background:${corBarra};"></div>
        </div>
      </div>
    `;
  }).join('');
}

// =========================================================
// MÓDULO 4: AJUSTES & CONFIGURAÇÕES
// =========================================================
function renderizarConfiguracoes() {
  document.getElementById('lista-membros-config').innerHTML = membros.length === 0
    ? '<span style="font-size:0.84rem;color:var(--text-secondary);">Nenhum morador cadastrado.</span>'
    : membros.map((m) => `
      <div class="mini-row">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <span class="dot-cor" style="background:${m.cor}"></span>
          <div style="min-width:0;">
            <strong style="display:block;">${escaparHTML(m.nome)}</strong>
            ${m.email ? `<small style="color:var(--text-secondary);font-size:0.74rem;">${escaparHTML(m.email)}</small>` : ''}
          </div>
        </div>
        <button type="button" class="action-mini-btn del" onclick="excluirMembro(${m.id})"><i data-lucide="trash-2"></i></button>
      </div>
    `).join('');

  document.getElementById('lista-categorias-config').innerHTML = categorias.length === 0
    ? '<span style="font-size:0.84rem;color:var(--text-secondary);">Nenhum cômodo cadastrado.</span>'
    : categorias.map((c) => `
      <div class="mini-row">
        <span>${escaparHTML(c.icone)} <strong>${escaparHTML(c.nome)}</strong></span>
        <button type="button" class="action-mini-btn del" onclick="excluirCategoria(${c.id})"><i data-lucide="trash-2"></i></button>
      </div>
    `).join('');

  document.getElementById('lista-catfin-config').innerHTML = categoriasFin.map((c) => `
    <div class="mini-row">
      <span>${escaparHTML(c.icone)} <strong>${escaparHTML(c.nome)}</strong> <span class="meta-tag">${c.tipo === 'receita' ? 'Receita' : 'Despesa'}</span></span>
      <button type="button" class="action-mini-btn del" onclick="excluirCatFinanceira(${c.id})"><i data-lucide="trash-2"></i></button>
    </div>
  `).join('');

  atualizarIcones();
}

document.getElementById('form-membro').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('input-nome-membro').value.trim();
  const email = document.getElementById('input-email-membro').value.trim().toLowerCase() || null;
  const cor = document.getElementById('input-cor-membro').value;
  if (!nome) return;

  const { error } = await db.from('membros').insert([{ nome, email, cor }]);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  document.getElementById('form-membro').reset();
  mostrarToast('👤 Morador adicionado!');
  await carregarBaseCasa();
  renderizarConfiguracoes();
});

async function excluirMembro(id) {
  if (!confirm('Remover este morador? As tarefas dele ficarão sem responsável.')) return;
  const { error } = await db.from('membros').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Removido.');
  await carregarBaseCasa();
  renderizarConfiguracoes();
}

document.getElementById('form-categoria').addEventListener('submit', async (e) => {
  e.preventDefault();
  const icone = document.getElementById('input-icone-categoria').value.trim() || '🏠';
  const nome = document.getElementById('input-nome-categoria').value.trim();
  if (!nome) return;

  const { error } = await db.from('categorias').insert([{ icone, nome }]);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  document.getElementById('input-nome-categoria').value = '';
  mostrarToast('🏠 Cômodo adicionado!');
  await carregarBaseCasa();
  renderizarConfiguracoes();
});

async function excluirCategoria(id) {
  if (!confirm('Remover este cômodo?')) return;
  const { error } = await db.from('categorias').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Removido.');
  await carregarBaseCasa();
  renderizarConfiguracoes();
}

document.getElementById('form-cat-financeira').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('input-catfin-nome').value.trim();
  const tipo = document.getElementById('select-catfin-tipo').value;
  const icone = document.getElementById('input-catfin-icone').value.trim() || '💸';
  const cor = document.getElementById('input-catfin-cor').value;
  if (!nome) return;

  const { error } = await db.from('categorias_financeiras').insert([{ nome, tipo, icone, cor }]);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  document.getElementById('input-catfin-nome').value = '';
  mostrarToast('🏷️ Categoria financeira adicionada!');
  await carregarDadosFinanceiros();
  renderizarConfiguracoes();
});

async function excluirCatFinanceira(id) {
  if (!confirm('Remover esta categoria financeira? As metas dela também serão apagadas.')) return;
  const { error } = await db.from('categorias_financeiras').delete().eq('id', id);
  if (error) { mostrarToast('Erro: ' + error.message, 'erro'); return; }
  mostrarToast('🗑️ Removida.');
  await carregarDadosFinanceiros();
  renderizarConfiguracoes();
}

// =========================================================
// LEMBRETES LOCAIS
// =========================================================
const horaSalva = localStorage.getItem('hora-lembrete-casa');
if (horaSalva) document.getElementById('input-hora-lembrete').value = horaSalva;

document.getElementById('btn-ativar-lembretes').addEventListener('click', async () => {
  const hora = document.getElementById('input-hora-lembrete').value.trim() || '08:30';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) {
    mostrarToast('Use o formato HH:MM (ex.: 08:30).', 'erro');
    return;
  }
  localStorage.setItem('hora-lembrete-casa', hora);

  if (!('Notification' in window)) {
    mostrarToast(`Horário salvo (${hora}). Este navegador não suporta notificações.`);
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    mostrarToast(`🔔 Notificações ativadas! Resumo às ${hora}.`);
  } else {
    mostrarToast('Permissão de notificação não concedida.', 'erro');
  }
});

setInterval(() => {
  if (!usuarioAtual || !('Notification' in window) || Notification.permission !== 'granted') return;
  const horaAlvo = localStorage.getItem('hora-lembrete-casa') || '08:30';
  const agora = new Date();
  const hm = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  const chave = `notif-${hojeLocalISO()}-${hm}`;
  if (hm === horaAlvo && !localStorage.getItem(chave)) {
    localStorage.setItem(chave, '1');
    const hoje = hojeLocalISO();
    const pendentesHoje = tarefas.filter((t) => !t.concluida && t.data_prevista <= hoje);
    if (pendentesHoje.length > 0) {
      new Notification('Casa em Ordem', {
        body: `Você tem ${pendentesHoje.length} tarefa(s) para hoje ou atrasada(s).`,
      });
    }
  }
}, 30000);

// =========================================================
// REALTIME SUPABASE & INICIALIZAÇÃO
// =========================================================
function iniciarRealtime() {
  if (canalRealtime) db.removeChannel(canalRealtime);

  const dispararSync = () => {
    clearTimeout(timerRealtime);
    timerRealtime = setTimeout(() => {
      recarregarTudo().catch((err) => console.error('Sync realtime:', err));
    }, 220);
  };

  canalRealtime = db
    .channel('casa-em-ordem-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'membros' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categorias' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefas' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'subtarefas' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'produtos' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'compras' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'itens_compra' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'contas_financeiras' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categorias_financeiras' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lancamentos_financeiros' }, dispararSync)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'metas_financeiras' }, dispararSync)
    .subscribe((status) => {
      const dot = document.getElementById('dot-realtime');
      const txt = document.getElementById('status-conexao');
      if (status === 'SUBSCRIBED') {
        dot.style.background = 'var(--emerald)';
        txt.textContent = 'Ao vivo';
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        dot.style.background = 'var(--danger)';
        txt.textContent = 'Reconectando...';
      }
    });
}

let sessaoUsuarioIdAtiva = null;

async function ativarSessao(session) {
  if (!session || !session.user) {
    usuarioAtual = null;
    membroLogado = null;
    sessaoUsuarioIdAtiva = null;
    if (canalRealtime) {
      db.removeChannel(canalRealtime);
      canalRealtime = null;
    }
    document.getElementById('app-shell').classList.add('oculto');
    document.getElementById('tela-login').classList.remove('oculto');
    atualizarIcones();
    return;
  }

  usuarioAtual = session.user;

  // Evita recarregar tudo de novo se for o mesmo usuário já ativo
  if (sessaoUsuarioIdAtiva === session.user.id) return;
  sessaoUsuarioIdAtiva = session.user.id;

  document.getElementById('tela-login').classList.add('oculto');
  document.getElementById('login-feedback').className = 'login-feedback oculto';
  document.getElementById('app-shell').classList.remove('oculto');

  try {
    await recarregarTudo();
    iniciarRealtime();
    navegarModulo(moduloAtual);
  } catch (err) {
    console.error(err);
    mostrarToast('Erro ao carregar dados: ' + err.message, 'erro');
  }
}

db.auth.onAuthStateChange((event, session) => {
  // Renovação de token não precisa recarregar o app inteiro
  if (event === 'TOKEN_REFRESHED') return;
  // setTimeout evita travamento ao chamar o Supabase dentro do listener de auth
  setTimeout(() => ativarSessao(session), 0);
});

atualizarIcones();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.warn('Service Worker:', err);
    });
  });
}