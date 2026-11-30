// =========================================================
// CONFIGURAÇÃO DO SUPABASE
// =========================================================
const SUPABASE_URL = 'https://bmcsutuapnkgdzlsvbox.supabase.co';
const SUPABASE_KEY = 'sb_publishable_tmyvceTKYJMrr907MgGbwQ_0mvlX3F0';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Estado global - Tarefas
let tarefas = [];
let membros = [];
let categorias = [];
let placarSemanal = [];

// Estado global - Mercado & Compras
let produtos = [];
let compras = [];
let itensCompra = [];

let abaAtual = 'afazeres';
let editandoId = null;
let trocaRapidaTarefaId = null;
const caixasSubAberta = new Set();

// Gráficos Chart.js
let chartStatus = null;
let chartPessoas = null;
let chartSemana = null;
let chartPrecoProduto = null;

// Filtros Tarefas
let filtroStatusAfazeres = 'todos';
let filtroPessoaAfazeres = 'todos';
let filtroCatAfazeres = 'todas';
let buscaAfazeres = '';

let limiteConcluidos = 10;
let buscaConcluidos = '';
let filtroCatConcluidos = 'todas';
let filtroPessoaConcluidos = 'todos';

// Filtros e Estado Mercado
let editandoCompraId = null;
let editandoProdutoId = null;
let fotoBase64Atual = null;
let filtroStatusMercado = 'todos';
let filtroCorredorMercado = 'todos';
let buscaMercado = '';
let buscaCatalogo = '';
let filtroCorredorCatalogo = 'todos';
const comprasHistoricoExpandidas = new Set();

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

// Elementos do DOM
const appShellEl = document.querySelector('.app-shell');
const painelFormularioEl = document.getElementById('painel-formulario');
const tituloFormularioEl = document.getElementById('titulo-formulario');
const btnSubmitTarefaEl = document.getElementById('btn-submit-tarefa');
const btnCancelarEdicaoEl = document.getElementById('btn-cancelar-edicao');

const inputTituloEl = document.getElementById('input-titulo');
const selectMembroEl = document.getElementById('select-membro');
const selectCategoriaEl = document.getElementById('select-categoria');
const inputDataEl = document.getElementById('input-data');
const selectTurnoEl = document.getElementById('select-turno');
const selectRecorrenciaEl = document.getElementById('select-recorrencia');
const statusConexaoEl = document.getElementById('status-conexao');

const hojeISO = new Date().toLocaleDateString('en-CA');
inputDataEl.value = hojeISO;
document.getElementById('input-compra-data').value = hojeISO;

// =========================================================
// UTILITÁRIOS GERAIS
// =========================================================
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

function formatarDataBR(dataISO) {
  if (!dataISO) return '';
  if (dataISO === hojeISO) return 'Hoje';
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}`;
}

function formatarDataCompletaBR(dataISO) {
  if (!dataISO) return '';
  const [ano, mes, dia] = dataISO.split('-');
  return `${dia}/${mes}/${ano}`;
}

function mostrarToast(mensagem, tipo = 'sucesso') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${tipo}`;
  toast.textContent = mensagem;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 2800);
}

// Redimensiona e comprime foto da etiqueta no navegador antes de salvar
function comprimirImagemBase64(file, maxLargura = 640, qualidade = 0.68) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let largura = img.width;
        let altura = img.height;
        if (largura > maxLargura) {
          altura = Math.round((altura * maxLargura) / largura);
          largura = maxLargura;
        }
        const canvas = document.createElement('canvas');
        canvas.width = largura;
        canvas.height = altura;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, largura, altura);
        resolve(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function abrirModalFoto(base64Src, titulo) {
  document.getElementById('modal-foto-img').src = base64Src;
  document.getElementById('modal-foto-legenda').textContent = titulo || 'Foto da Etiqueta';
  document.getElementById('modal-foto').classList.remove('oculto');
}

document.getElementById('btn-fechar-modal-foto').addEventListener('click', () => {
  document.getElementById('modal-foto').classList.add('oculto');
});

document.getElementById('modal-foto').addEventListener('click', (e) => {
  if (e.target.id === 'modal-foto') {
    document.getElementById('modal-foto').classList.add('oculto');
  }
});

// =========================================================
// NAVEGAÇÃO POR ABAS E BARRA LATERAL RETRÁTIL
// =========================================================
function toggleSidebar() {
  if (window.innerWidth <= 768) {
    appShellEl.classList.toggle('sidebar-aberta-mobile');
  } else {
    appShellEl.classList.toggle('sidebar-recolhida');
  }
}

function fecharSidebarMobile() {
  appShellEl.classList.remove('sidebar-aberta-mobile');
}

document.getElementById('btn-toggle-sidebar').addEventListener('click', toggleSidebar);
document.getElementById('btn-fechar-sidebar').addEventListener('click', fecharSidebarMobile);
document.getElementById('sidebar-backdrop').addEventListener('click', fecharSidebarMobile);

function mudarAba(novaAba) {
  abaAtual = novaAba;

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.aba === novaAba);
  });

  const todasViews = [
    'afazeres',
    'concluidos',
    'estatisticas',
    'mercado',
    'mercado-historico',
    'mercado-produtos',
    'configuracoes',
  ];

  todasViews.forEach((v) => {
    document.getElementById(`view-${v}`).classList.toggle('oculto', v !== novaAba);
  });

  const titulos = {
    afazeres: ['Afazeres', 'Tarefas pendentes da casa'],
    concluidos: ['Concluídos', 'Histórico de tarefas finalizadas'],
    estatisticas: ['Estatísticas', 'Indicadores de desempenho e divisão da casa'],
    mercado: ['Carrinho & Lista', 'Controle de orçamento e itens por corredor'],
    'mercado-historico': ['Histórico & Preços', 'Compras anteriores e variação de valores'],
    'mercado-produtos': ['Catálogo de Produtos', 'Base de itens, unidades e preços de referência'],
    configuracoes: ['Configurações', 'Gerencie moradores e cômodos da casa'],
  };

  document.getElementById('titulo-pagina').textContent = titulos[novaAba][0];
  document.getElementById('subtitulo-pagina').textContent = titulos[novaAba][1];

  // Botão principal do topo muda conforme o contexto (Tarefas vs Mercado)
  const btnTopo = document.getElementById('btn-nova-tarefa');
  if (novaAba.startsWith('mercado')) {
    btnTopo.textContent = '+ Nova Compra';
  } else {
    btnTopo.textContent = '+ Nova Tarefa';
  }

  if (novaAba === 'concluidos') {
    limiteConcluidos = 10;
    renderizarConcluidos();
  } else if (novaAba === 'estatisticas') {
    renderizarEstatisticas();
  } else if (novaAba === 'mercado') {
    renderizarModuloMercado();
  } else if (novaAba === 'mercado-historico') {
    renderizarHistoricoMercado();
  } else if (novaAba === 'mercado-produtos') {
    renderizarCatalogoProdutos();
  }

  fecharSidebarMobile();
}

document.querySelectorAll('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => mudarAba(btn.dataset.aba));
});

// =========================================================
// LEITURA DO BANCO DE DADOS (TAREFAS + MERCADO)
// =========================================================
async function carregarMembros() {
  const { data, error } = await db.from('membros').select('*').order('nome', { ascending: true });
  if (error) throw error;
  membros = data;
  renderizarMembros();
}

async function carregarCategorias() {
  const { data, error } = await db.from('categorias').select('*').order('nome', { ascending: true });
  if (error) throw error;
  categorias = data;
  renderizarCategorias();
}

async function carregarPlacarSemanal() {
  const { data, error } = await db.from('placar_semanal').select('*');
  if (!error && data) {
    placarSemanal = data;
    renderizarPlacarSemanal();
  }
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

  tarefas = data.map((t) => ({
    ...t,
    subtarefas: (t.subtarefas || []).sort((a, b) => a.id - b.id),
  }));

  atualizarContadoresGerais();
  renderizarFiltrosAfazeres();
  renderizarAfazeres();
  renderizarConcluidos();

  if (abaAtual === 'estatisticas') renderizarEstatisticas();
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
  renderizarModuloMercado();
  renderizarCatalogoProdutos();
  if (abaAtual === 'mercado-historico') {
    renderizarHistoricoMercado();
  }
}

async function recarregarTudo() {
  await Promise.all([carregarMembros(), carregarCategorias()]);
  await Promise.all([carregarTarefas(), carregarPlacarSemanal(), carregarDadosMercado()]);
  statusConexaoEl.textContent = 'PostgreSQL conectado';
  statusConexaoEl.style.color = '';
}

// =========================================================
// MÓDULO 1: TAREFAS DA CASA
// =========================================================
function tarefaEstaAtrasada(tarefa) {
  return !tarefa.concluida && tarefa.data_prevista < hojeISO;
}

function calcularProximaData(dataAtualISO, recorrencia) {
  const baseISO = dataAtualISO < hojeISO ? hojeISO : dataAtualISO;
  const [ano, mes, dia] = baseISO.split('-').map(Number);
  const data = new Date(ano, mes - 1, dia);
  data.setDate(data.getDate() + (recorrencia === 'semanal' ? 7 : 1));
  return data.toLocaleDateString('en-CA');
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

function abrirFormulario(modoEdicao = false) {
  if (abaAtual !== 'afazeres') mudarAba('afazeres');
  painelFormularioEl.classList.remove('oculto');
  if (!modoEdicao) {
    editandoId = null;
    tituloFormularioEl.textContent = 'Nova Tarefa';
    btnSubmitTarefaEl.textContent = 'Salvar Tarefa';
    btnCancelarEdicaoEl.classList.add('oculto');
  }
  inputTituloEl.focus();
}

function fecharFormulario() {
  painelFormularioEl.classList.add('oculto');
  editandoId = null;
  inputTituloEl.value = '';
  inputDataEl.value = hojeISO;
  selectTurnoEl.value = 'Qualquer hora';
  selectRecorrenciaEl.value = 'unica';
}

function iniciarEdicaoTarefa(id) {
  const tarefa = tarefas.find((t) => t.id === id);
  if (!tarefa) return;

  editandoId = id;
  tituloFormularioEl.textContent = 'Editar Tarefa';
  btnSubmitTarefaEl.textContent = 'Atualizar Tarefa';
  btnCancelarEdicaoEl.classList.remove('oculto');

  inputTituloEl.value = tarefa.titulo;
  selectMembroEl.value = tarefa.membro_id ? String(tarefa.membro_id) : '';
  selectCategoriaEl.value = tarefa.categoria_id ? String(tarefa.categoria_id) : '';
  inputDataEl.value = tarefa.data_prevista;
  selectTurnoEl.value = tarefa.turno;
  selectRecorrenciaEl.value = tarefa.recorrencia || 'unica';

  abrirFormulario(true);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('btn-nova-tarefa').addEventListener('click', () => {
  if (abaAtual.startsWith('mercado')) {
    abrirModalNovaCompra(false);
    return;
  }
  if (painelFormularioEl.classList.contains('oculto')) {
    fecharFormulario();
    abrirFormulario(false);
  } else {
    fecharFormulario();
  }
});

document.getElementById('btn-fechar-form').addEventListener('click', fecharFormulario);
btnCancelarEdicaoEl.addEventListener('click', fecharFormulario);

document.getElementById('form-tarefa').addEventListener('submit', async (e) => {
  e.preventDefault();
  const titulo = inputTituloEl.value.trim();
  const membro_id = selectMembroEl.value ? Number(selectMembroEl.value) : null;
  const categoria_id = selectCategoriaEl.value ? Number(selectCategoriaEl.value) : null;
  const data_prevista = inputDataEl.value;
  const turno = selectTurnoEl.value;
  const recorrencia = selectRecorrenciaEl.value;

  if (!membro_id) {
    mostrarToast('Cadastre uma pessoa em Configurações primeiro.', 'erro');
    mudarAba('configuracoes');
    return;
  }

  btnSubmitTarefaEl.disabled = true;
  try {
    if (editandoId !== null) {
      const { error } = await db
        .from('tarefas')
        .update({ titulo, membro_id, categoria_id, data_prevista, turno, recorrencia })
        .eq('id', editandoId);
      if (error) throw error;
      fecharFormulario();
      mostrarToast('✏️ Tarefa atualizada!');
    } else {
      const { error } = await db
        .from('tarefas')
        .insert([{ titulo, membro_id, categoria_id, data_prevista, turno, recorrencia }]);
      if (error) throw error;
      inputTituloEl.value = '';
      mostrarToast('✅ Tarefa adicionada!');
    }
    await carregarTarefas();
  } catch (error) {
    mostrarToast('Erro ao salvar: ' + error.message, 'erro');
  } finally {
    btnSubmitTarefaEl.disabled = false;
  }
});

async function alternarStatusTarefa(id) {
  const tarefa = tarefas.find((t) => t.id === id);
  if (!tarefa) return;

  const marcandoComoFeita = !tarefa.concluida;
  const quemConcluiuId = marcandoComoFeita
    ? (tarefa.membro_id || (membros[0] ? membros[0].id : null))
    : null;

  const { error } = await db
    .from('tarefas')
    .update({
      concluida: marcandoComoFeita,
      concluida_em: marcandoComoFeita ? new Date().toISOString() : null,
      concluida_por: quemConcluiuId,
    })
    .eq('id', id);

  if (error) {
    mostrarToast('Erro ao atualizar status: ' + error.message, 'erro');
    return;
  }

  if (marcandoComoFeita && (tarefa.recorrencia === 'diaria' || tarefa.recorrencia === 'semanal')) {
    const proximaData = calcularProximaData(tarefa.data_prevista, tarefa.recorrencia);
    const { data: novaTarefa, error: erroRec } = await db
      .from('tarefas')
      .insert([{
        titulo: tarefa.titulo,
        membro_id: tarefa.membro_id,
        categoria_id: tarefa.categoria_id,
        data_prevista: proximaData,
        turno: tarefa.turno,
        recorrencia: tarefa.recorrencia,
      }])
      .select()
      .single();

    if (!erroRec && novaTarefa && tarefa.subtarefas.length > 0) {
      const copiasSub = tarefa.subtarefas.map((s) => ({
        tarefa_id: novaTarefa.id,
        titulo: s.titulo,
        feita: false,
      }));
      await db.from('subtarefas').insert(copiasSub);
    }
    mostrarToast('🔁 Concluída! Próxima repetição agendada.');
  } else {
    mostrarToast(marcandoComoFeita ? '🎉 Tarefa movida para Concluídos!' : '↩️ Tarefa reaberta.');
  }

  await Promise.all([carregarTarefas(), carregarPlacarSemanal()]);
}

function abrirTrocaRapida(event, tarefaId) {
  event.stopPropagation();
  trocaRapidaTarefaId = trocaRapidaTarefaId === tarefaId ? null : tarefaId;
  renderizarAfazeres();
}

async function reatribuirTarefa(tarefaId, novoMembroId) {
  trocaRapidaTarefaId = null;
  const { error } = await db.from('tarefas').update({ membro_id: novoMembroId }).eq('id', tarefaId);
  if (error) {
    mostrarToast('Erro ao reatribuir: ' + error.message, 'erro');
    return;
  }
  mostrarToast('👤 Responsável alterado!');
  await carregarTarefas();
}

function alternarCaixaSubtarefa(tarefaId) {
  if (caixasSubAberta.has(tarefaId)) caixasSubAberta.delete(tarefaId);
  else caixasSubAberta.add(tarefaId);
  renderizarAfazeres();
}

async function adicionarSubtarefa(event, tarefaId) {
  event.preventDefault();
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

async function alternarSubtarefa(subId, estadoAtual) {
  const { error } = await db.from('subtarefas').update({ feita: !estadoAtual }).eq('id', subId);
  if (error) {
    mostrarToast('Erro ao atualizar etapa: ' + error.message, 'erro');
    return;
  }
  await carregarTarefas();
}

async function excluirSubtarefa(subId) {
  const { error } = await db.from('subtarefas').delete().eq('id', subId);
  if (error) {
    mostrarToast('Erro ao excluir etapa: ' + error.message, 'erro');
    return;
  }
  await carregarTarefas();
}

async function excluirTarefa(id) {
  const { error } = await db.from('tarefas').delete().eq('id', id);
  if (error) {
    mostrarToast('Erro ao excluir tarefa: ' + error.message, 'erro');
    return;
  }
  if (editandoId === id) fecharFormulario();
  mostrarToast('🗑️ Tarefa removida.');
  await Promise.all([carregarTarefas(), carregarPlacarSemanal()]);
}

document.getElementById('btn-limpar-feitas').addEventListener('click', async () => {
  const qtd = tarefas.filter((t) => t.concluida).length;
  if (qtd === 0) return;
  if (!confirm(`Apagar permanentemente todas as ${qtd} tarefa(s) concluída(s)?`)) return;
  const { error } = await db.from('tarefas').delete().eq('concluida', true);
  if (error) {
    mostrarToast('Erro ao limpar histórico: ' + error.message, 'erro');
    return;
  }
  mostrarToast('🧹 Histórico limpo.');
  await Promise.all([carregarTarefas(), carregarPlacarSemanal()]);
});

// Configurações: Pessoas e Cômodos
document.getElementById('form-membro').addEventListener('submit', async (e) => {
  e.preventDefault();
  const inputNome = document.getElementById('input-nome-membro');
  const nome = inputNome.value.trim();
  const cor = document.getElementById('input-cor-membro').value;
  if (!nome) return;
  const { error } = await db.from('membros').insert([{ nome, cor }]);
  if (error) {
    mostrarToast('Erro ao adicionar pessoa: ' + error.message, 'erro');
    return;
  }
  inputNome.value = '';
  mostrarToast(`👤 ${nome} adicionado(a)!`);
  await Promise.all([carregarMembros(), carregarPlacarSemanal()]);
});

async function excluirMembro(id) {
  const membro = membros.find((m) => m.id === id);
  if (!membro || !confirm(`Remover "${membro.nome}" da casa?`)) return;
  const { error } = await db.from('membros').delete().eq('id', id);
  if (error) {
    mostrarToast('Erro ao remover pessoa: ' + error.message, 'erro');
    return;
  }
  if (filtroPessoaAfazeres === String(id)) filtroPessoaAfazeres = 'todos';
  if (filtroPessoaConcluidos === String(id)) filtroPessoaConcluidos = 'todos';
  await recarregarTudo();
}

document.getElementById('form-categoria').addEventListener('submit', async (e) => {
  e.preventDefault();
  const inputIcone = document.getElementById('input-icone-categoria');
  const inputNome = document.getElementById('input-nome-categoria');
  const icone = inputIcone.value.trim() || '🏠';
  const nome = inputNome.value.trim();
  if (!nome) return;
  const { error } = await db.from('categorias').insert([{ nome, icone }]);
  if (error) {
    mostrarToast('Erro ao adicionar cômodo: ' + error.message, 'erro');
    return;
  }
  inputNome.value = '';
  mostrarToast(`${icone} Cômodo "${nome}" adicionado!`);
  await carregarCategorias();
  renderizarFiltrosAfazeres();
});

async function excluirCategoria(id) {
  const cat = categorias.find((c) => c.id === id);
  if (!cat || !confirm(`Remover o cômodo "${cat.nome}"?`)) return;
  const { error } = await db.from('categorias').delete().eq('id', id);
  if (error) {
    mostrarToast('Erro ao remover cômodo: ' + error.message, 'erro');
    return;
  }
  if (filtroCatAfazeres === String(id)) filtroCatAfazeres = 'todas';
  if (filtroCatConcluidos === String(id)) filtroCatConcluidos = 'todas';
  await Promise.all([carregarCategorias(), carregarTarefas()]);
}

function renderizarMembros() {
  selectMembroEl.innerHTML = membros.length === 0
    ? '<option value="">Cadastre uma pessoa em Configurações</option>'
    : membros.map((m) => `<option value="${m.id}">${escaparHTML(m.nome)}</option>`).join('');

  const filtroPessoaConcEl = document.getElementById('filtro-pessoa-concluidos');
  filtroPessoaConcEl.innerHTML =
    '<option value="todos">Todas as pessoas</option>' +
    membros.map((m) => `<option value="${m.id}">${escaparHTML(m.nome)}</option>`).join('');
  filtroPessoaConcEl.value = filtroPessoaConcluidos;

  const listaConfigEl = document.getElementById('lista-membros-config');
  listaConfigEl.innerHTML = membros.length === 0
    ? '<p class="texto-suave">Nenhuma pessoa cadastrada.</p>'
    : membros.map((m) => {
        const inicial = escaparHTML(m.nome.trim().charAt(0).toUpperCase() || '?');
        return `
          <div class="item-config-row">
            <div class="item-config-info">
              <span class="avatar-config" style="background:${m.cor}">${inicial}</span>
              <span>${escaparHTML(m.nome)}</span>
            </div>
            <button type="button" class="btn-danger-soft" onclick="excluirMembro(${m.id})">Remover</button>
          </div>
        `;
      }).join('');
}

function renderizarCategorias() {
  selectCategoriaEl.innerHTML =
    '<option value="">Sem cômodo</option>' +
    categorias.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</option>`).join('');

  const filtroCatConcEl = document.getElementById('filtro-cat-concluidos');
  filtroCatConcEl.innerHTML =
    '<option value="todas">Todos os cômodos</option>' +
    categorias.map((c) => `<option value="${c.id}">${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</option>`).join('');
  filtroCatConcEl.value = filtroCatConcluidos;

  const listaConfigEl = document.getElementById('lista-categorias-config');
  listaConfigEl.innerHTML = categorias.length === 0
    ? '<p class="texto-suave">Nenhum cômodo cadastrado.</p>'
    : categorias.map((c) => `
        <div class="item-config-row">
          <div class="item-config-info">
            <span class="icone-comodo-box">${escaparHTML(c.icone)}</span>
            <span>${escaparHTML(c.nome)}</span>
          </div>
          <button type="button" class="btn-danger-soft" onclick="excluirCategoria(${c.id})">Remover</button>
        </div>
      `).join('');
}

function atualizarContadoresGerais() {
  const pendentes = tarefas.filter((t) => !t.concluida);
  const concluidas = tarefas.filter((t) => t.concluida);
  const total = tarefas.length;
  const pct = total === 0 ? 0 : Math.round((concluidas.length / total) * 100);

  document.getElementById('badge-qtd-afazeres').textContent = pendentes.length;
  document.getElementById('badge-qtd-concluidos').textContent = concluidas.length;
  document.getElementById('texto-progresso').textContent = `${concluidas.length} de ${total} concluídas`;
  document.getElementById('pct-pill').textContent = `${pct}%`;
  document.getElementById('barra-preenchimento').style.width = `${pct}%`;

  const qtdAtrasadas = pendentes.filter(tarefaEstaAtrasada).length;
  const chipAtrasadas = document.getElementById('chip-atrasadas');
  if (qtdAtrasadas > 0) {
    chipAtrasadas.classList.remove('oculto');
    chipAtrasadas.textContent = `Atrasadas (${qtdAtrasadas})`;
  } else {
    chipAtrasadas.classList.add('oculto');
    if (filtroStatusAfazeres === 'atrasadas') filtroStatusAfazeres = 'todos';
  }
}

function renderizarPlacarSemanal() {
  const blocoEl = document.getElementById('bloco-placar');
  const listaEl = document.getElementById('lista-placar');
  const ativos = placarSemanal.filter((p) => p.total_concluidas > 0);
  if (ativos.length === 0) {
    blocoEl.classList.add('oculto');
    return;
  }
  blocoEl.classList.remove('oculto');
  listaEl.innerHTML = ativos.map((p, idx) => `
    <span class="placar-badge">
      <span class="placar-bolinha" style="background:${p.cor}"></span>
      <span>${idx === 0 ? '🥇 ' : ''}${escaparHTML(p.nome)}: <strong>${p.total_concluidas}</strong></span>
    </span>
  `).join('');
}

function renderizarFiltrosAfazeres() {
  const pendentes = tarefas.filter((t) => !t.concluida);
  const pessoasContainer = document.getElementById('filtros-pessoas-afazeres');
  let htmlPessoas = `
    <button type="button" class="pill-filtro pill-filtro-pessoa ${filtroPessoaAfazeres === 'todos' ? 'active' : ''}" onclick="selecionarPessoaAfazeres('todos')">
      <span class="avatar-inicial" style="background:#64748b">🏠</span>
      <span>Todos</span>
      <span class="contador-pill">${pendentes.length}</span>
    </button>
  `;
  htmlPessoas += membros.map((m) => {
    const qtd = pendentes.filter((t) => String(t.membro_id) === String(m.id)).length;
    const inicial = escaparHTML(m.nome.trim().charAt(0).toUpperCase() || '?');
    return `
      <button type="button" class="pill-filtro pill-filtro-pessoa ${filtroPessoaAfazeres === String(m.id) ? 'active' : ''}" onclick="selecionarPessoaAfazeres('${m.id}')">
        <span class="avatar-inicial" style="background:${m.cor}">${inicial}</span>
        <span>${escaparHTML(m.nome)}</span>
        <span class="contador-pill">${qtd}</span>
      </button>
    `;
  }).join('');
  pessoasContainer.innerHTML = htmlPessoas;

  const catContainer = document.getElementById('filtros-categorias-afazeres');
  let htmlCats = `
    <button type="button" class="pill-filtro ${filtroCatAfazeres === 'todas' ? 'active' : ''}" onclick="selecionarCatAfazeres('todas')">
      <span>✨ Todos</span>
    </button>
  `;
  htmlCats += categorias.map((c) => `
    <button type="button" class="pill-filtro ${filtroCatAfazeres === String(c.id) ? 'active' : ''}" onclick="selecionarCatAfazeres('${c.id}')">
      <span>${escaparHTML(c.icone)} ${escaparHTML(c.nome)}</span>
    </button>
  `).join('');
  catContainer.innerHTML = htmlCats;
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

function obterBadgeTurno(turno) {
  if (turno === 'Manhã') return '<span class="badge-info turno-manha">☀️ Manhã</span>';
  if (turno === 'Tarde') return '<span class="badge-info turno-tarde">🌤️ Tarde</span>';
  if (turno === 'Noite') return '<span class="badge-info turno-noite">🌙 Noite</span>';
  return '<span class="badge-info">🕒 Qualquer hora</span>';
}

function renderizarAfazeres() {
  const container = document.getElementById('lista-afazeres');
  const pendentes = tarefas.filter((t) => {
    if (t.concluida) return false;
    if (filtroStatusAfazeres === 'hoje' && t.data_prevista !== hojeISO) return false;
    if (filtroStatusAfazeres === 'atrasadas' && !tarefaEstaAtrasada(t)) return false;
    if (filtroPessoaAfazeres !== 'todos' && String(t.membro_id) !== filtroPessoaAfazeres) return false;
    if (filtroCatAfazeres !== 'todas' && String(t.categoria_id) !== filtroCatAfazeres) return false;
    if (buscaAfazeres && !t.titulo.toLowerCase().includes(buscaAfazeres)) return false;
    return true;
  });

  if (pendentes.length === 0) {
    container.innerHTML = '<p class="vazio card">Nenhum afazer pendente neste filtro. 🎉</p>';
    return;
  }

  container.innerHTML = pendentes.map((t) => {
    const pessoaNome = t.responsavel ? escaparHTML(t.responsavel.nome) : 'Sem responsável';
    const pessoaCor = t.responsavel ? t.responsavel.cor : '#64748b';
    const atrasada = tarefaEstaAtrasada(t);
    const catBadge = t.categorias
      ? `<span class="badge-info">${escaparHTML(t.categorias.icone)} ${escaparHTML(t.categorias.nome)}</span>`
      : '';
    const recBadge = t.recorrencia === 'diaria'
      ? '<span class="badge-info badge-recorrencia">🔁 Diária</span>'
      : t.recorrencia === 'semanal'
        ? '<span class="badge-info badge-recorrencia">📅 Semanal</span>'
        : '';

    const subs = t.subtarefas || [];
    const subsFeitas = subs.filter((s) => s.feita).length;
    const mostrarSubBox = subs.length > 0 || caixasSubAberta.has(t.id);

    const trocaRapidaHTML = trocaRapidaTarefaId === t.id
      ? `
        <div class="troca-rapida-box">
          <span class="troca-rapida-label">Passar para:</span>
          ${membros.map((m) => `
            <button type="button" class="btn-troca-opcao" onclick="reatribuirTarefa(${t.id}, ${m.id})">
              <span class="placar-bolinha" style="background:${m.cor}"></span>
              <span>${escaparHTML(m.nome)}</span>
            </button>
          `).join('')}
        </div>
      `
      : '';

    const subtarefasHTML = mostrarSubBox
      ? `
        <div class="subtarefas-container">
          <div class="subtarefas-header">
            <span>Etapas da tarefa</span>
            <span>${subsFeitas}/${subs.length}</span>
          </div>
          ${subs.length > 0 ? `
            <div class="lista-subtarefas">
              ${subs.map((s) => `
                <div class="subtarefa-item ${s.feita ? 'feita' : ''}">
                  <label class="subtarefa-esquerda">
                    <input type="checkbox" ${s.feita ? 'checked' : ''} onchange="alternarSubtarefa(${s.id}, ${s.feita})" />
                    <span>${escaparHTML(s.titulo)}</span>
                  </label>
                  <button type="button" class="btn-del-sub" onclick="excluirSubtarefa(${s.id})">×</button>
                </div>
              `).join('')}
            </div>
          ` : ''}
          <form class="form-nova-sub" onsubmit="adicionarSubtarefa(event, ${t.id})">
            <input type="text" id="input-sub-${t.id}" placeholder="Adicionar etapa..." required />
            <button type="submit" class="btn-secondary">+ Etapa</button>
          </form>
        </div>
      `
      : '';

    return `
      <div class="tarefa-item ${atrasada ? 'atrasada' : ''}" style="border-left-color:${pessoaCor}">
        <div class="tarefa-principal">
          <div class="tarefa-esquerda">
            <input type="checkbox" class="check-tarefa" onchange="alternarStatusTarefa(${t.id})" title="Concluir tarefa" />
            <div class="tarefa-conteudo">
              <span class="tarefa-titulo">${escaparHTML(t.titulo)}</span>
              <div class="tarefa-meta">
                <button type="button" class="btn-pill-pessoa" style="background:${pessoaCor}" onclick="abrirTrocaRapida(event, ${t.id})">
                  ${pessoaNome} ▾
                </button>
                ${catBadge}
                ${atrasada ? '<span class="badge-atrasada">⚠️ Atrasada</span>' : ''}
                <span class="badge-info">📅 ${formatarDataBR(t.data_prevista)}</span>
                ${obterBadgeTurno(t.turno)}
                ${recBadge}
              </div>
            </div>
          </div>

          <div class="tarefa-acoes">
            <button type="button" class="btn-acao" onclick="alternarCaixaSubtarefa(${t.id})" title="Checklist">☑️${subs.length > 0 ? subs.length : ''}</button>
            <button type="button" class="btn-acao" onclick="iniciarEdicaoTarefa(${t.id})" title="Editar">✏️</button>
            <button type="button" class="btn-acao btn-excluir" onclick="excluirTarefa(${t.id})" title="Excluir">🗑️</button>
          </div>
        </div>
        ${trocaRapidaHTML}
        ${subtarefasHTML}
      </div>
    `;
  }).join('');
}

function renderizarConcluidos() {
  const container = document.getElementById('lista-concluidos');
  const infoEl = document.getElementById('info-contagem-concluidos');
  const btnLimpar = document.getElementById('btn-limpar-feitas');
  const boxMais = document.getElementById('box-carregar-mais');

  const todasConcluidas = tarefas
    .filter((t) => t.concluida)
    .sort((a, b) => {
      const dataA = a.concluida_em ? new Date(a.concluida_em).getTime() : 0;
      const dataB = b.concluida_em ? new Date(b.concluida_em).getTime() : 0;
      return dataB - dataA || b.id - a.id;
    });

  btnLimpar.classList.toggle('oculto', todasConcluidas.length === 0);

  const temFiltroAtivo =
    buscaConcluidos !== '' ||
    filtroCatConcluidos !== 'todas' ||
    filtroPessoaConcluidos !== 'todos';

  const filtradas = todasConcluidas.filter((t) => {
    if (buscaConcluidos && !t.titulo.toLowerCase().includes(buscaConcluidos)) return false;
    if (filtroCatConcluidos !== 'todas' && String(t.categoria_id) !== filtroCatConcluidos) return false;
    const autorId = t.concluida_por || t.membro_id;
    if (filtroPessoaConcluidos !== 'todos' && String(autorId) !== filtroPessoaConcluidos) return false;
    return true;
  });

  const exibidas = temFiltroAtivo ? filtradas : filtradas.slice(0, limiteConcluidos);

  if (todasConcluidas.length === 0) {
    infoEl.textContent = 'Nenhuma tarefa concluída ainda';
    boxMais.classList.add('oculto');
    container.innerHTML = '<p class="vazio card">Quando você marcar uma tarefa como feita, ela aparecerá aqui.</p>';
    return;
  }

  if (temFiltroAtivo) {
    infoEl.textContent = `Filtro ativo: ${filtradas.length} tarefa(s) encontrada(s)`;
    boxMais.classList.add('oculto');
  } else {
    infoEl.textContent = `Mostrando ${exibidas.length} de ${todasConcluidas.length} concluída(s)`;
    boxMais.classList.toggle('oculto', exibidas.length >= filtradas.length);
  }

  container.innerHTML = exibidas.length === 0
    ? '<p class="vazio card">Nenhuma tarefa encontrada com esses filtros.</p>'
    : exibidas.map((t) => {
        const executor = t.quem_concluiu || t.responsavel;
        const executorNome = executor ? escaparHTML(executor.nome) : 'Sem responsável';
        const catBadge = t.categorias
          ? `<span class="badge-info">${escaparHTML(t.categorias.icone)} ${escaparHTML(t.categorias.nome)}</span>`
          : '';
        return `
          <div class="tarefa-item concluida">
            <div class="tarefa-principal">
              <div class="tarefa-esquerda">
                <input type="checkbox" class="check-tarefa" checked onchange="alternarStatusTarefa(${t.id})" />
                <div class="tarefa-conteudo">
                  <span class="tarefa-titulo">${escaparHTML(t.titulo)}</span>
                  <div class="tarefa-meta">
                    <span class="badge-feito-por">✅ Feito por ${executorNome}</span>
                    ${catBadge}
                    <span class="badge-info">🕒 ${formatarDataHoraConclusao(t.concluida_em)}</span>
                  </div>
                </div>
              </div>
              <div class="tarefa-acoes">
                <button type="button" class="btn-acao btn-excluir" onclick="excluirTarefa(${t.id})">🗑️</button>
              </div>
            </div>
          </div>
        `;
      }).join('');
}

document.getElementById('btn-carregar-mais').addEventListener('click', () => {
  limiteConcluidos += 10;
  renderizarConcluidos();
});

function renderizarEstatisticas() {
  const total = tarefas.length;
  const concluidas = tarefas.filter((t) => t.concluida);
  const pendentes = tarefas.filter((t) => !t.concluida);
  const atrasadas = pendentes.filter(tarefaEstaAtrasada);
  const emDia = pendentes.filter((t) => !tarefaEstaAtrasada(t));
  const paraHoje = pendentes.filter((t) => t.data_prevista === hojeISO);

  const ultimos7Dias = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toLocaleDateString('en-CA');
    const [, mes, dia] = iso.split('-');
    ultimos7Dias.push({ iso, label: `${dia}/${mes}`, qtd: 0 });
  }

  concluidas.forEach((t) => {
    if (!t.concluida_em) return;
    const dataConcISO = new Date(t.concluida_em).toLocaleDateString('en-CA');
    const diaEncontrado = ultimos7Dias.find((d) => d.iso === dataConcISO);
    if (diaEncontrado) diaEncontrado.qtd += 1;
  });

  const totalSemana = ultimos7Dias.reduce((acc, d) => acc + d.qtd, 0);
  const taxaPct = total === 0 ? 0 : Math.round((concluidas.length / total) * 100);

  document.getElementById('kpi-pendentes').textContent = pendentes.length;
  document.getElementById('kpi-pendentes-sub').textContent = `${paraHoje.length} agendada(s) para hoje`;
  document.getElementById('kpi-concluidas').textContent = concluidas.length;
  document.getElementById('kpi-concluidas-sub').textContent = `${taxaPct}% do total registrado`;
  document.getElementById('kpi-atrasadas').textContent = atrasadas.length;
  document.getElementById('kpi-atrasadas-sub').textContent = atrasadas.length === 0 ? 'Tudo em dia!' : 'Precisam de atenção';
  document.getElementById('kpi-semana').textContent = totalSemana;

  // Progresso por cômodo
  const comodosContainer = document.getElementById('lista-progresso-comodos');
  const grupos = categorias.map((c) => {
    const doComodo = tarefas.filter((t) => String(t.categoria_id) === String(c.id));
    return { nome: `${c.icone} ${c.nome}`, total: doComodo.length, feitas: doComodo.filter((t) => t.concluida).length };
  });
  const ativos = grupos.filter((g) => g.total > 0).sort((a, b) => b.total - a.total);
  comodosContainer.innerHTML = ativos.length === 0
    ? '<p class="texto-suave">Sem dados por cômodo ainda.</p>'
    : ativos.map((g) => {
        const pct = Math.round((g.feitas / g.total) * 100);
        return `
          <div class="comodo-stat-item">
            <div class="comodo-stat-topo">
              <span>${escaparHTML(g.nome)}</span>
              <span class="comodo-stat-numeros">${g.feitas}/${g.total} (${pct}%)</span>
            </div>
            <div class="comodo-barra-fundo"><div class="comodo-barra-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      }).join('');

  if (typeof Chart === 'undefined') return;
  const escuro = document.body.classList.contains('dark');
  const corTexto = escuro ? '#cbd5e1' : '#475569';
  const corGrade = escuro ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
  const corBordaCard = escuro ? '#162032' : '#ffffff';

  if (chartStatus) chartStatus.destroy();
  chartStatus = new Chart(document.getElementById('chart-status').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: total > 0 ? ['Concluídas', 'Em dia', 'Atrasadas'] : ['Sem tarefas'],
      datasets: [{
        data: total > 0 ? [concluidas.length, emDia.length, atrasadas.length] : [1],
        backgroundColor: total > 0 ? ['#10b981', '#6366f1', '#ef4444'] : ['#94a3b8'],
        borderColor: corBordaCard,
        borderWidth: 3,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: { legend: { position: 'bottom', labels: { color: corTexto, usePointStyle: true } } },
    },
  });

  if (chartPessoas) chartPessoas.destroy();
  chartPessoas = new Chart(document.getElementById('chart-pessoas').getContext('2d'), {
    type: 'bar',
    data: {
      labels: membros.length > 0 ? membros.map((m) => m.nome) : ['Sem pessoas'],
      datasets: [
        { label: 'Concluídas', data: membros.map((m) => concluidas.filter((t) => String(t.concluida_por || t.membro_id) === String(m.id)).length), backgroundColor: '#10b981', borderRadius: 6 },
        { label: 'A fazer', data: membros.map((m) => pendentes.filter((t) => String(t.membro_id) === String(m.id)).length), backgroundColor: '#6366f1', borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { stacked: true, ticks: { color: corTexto }, grid: { display: false } },
        y: { stacked: true, beginAtZero: true, ticks: { color: corTexto, precision: 0 }, grid: { color: corGrade } },
      },
      plugins: { legend: { position: 'bottom', labels: { color: corTexto, usePointStyle: true } } },
    },
  });

  if (chartSemana) chartSemana.destroy();
  chartSemana = new Chart(document.getElementById('chart-semana').getContext('2d'), {
    type: 'bar',
    data: {
      labels: ultimos7Dias.map((d) => d.label),
      datasets: [{ label: 'Concluídas', data: ultimos7Dias.map((d) => d.qtd), backgroundColor: '#8b5cf6', borderRadius: 8, maxBarThickness: 32 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: corTexto }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: corTexto, precision: 0 }, grid: { color: corGrade } },
      },
      plugins: { legend: { display: false } },
    },
  });
}

// =========================================================
// MÓDULO 2: GESTÃO DE MERCADO & COMPRAS
// =========================================================
function obterCompraAtiva() {
  return compras.find((c) => c.status === 'em_andamento') || null;
}

function abrirModalNovaCompra(modoEdicao = false) {
  if (abaAtual !== 'mercado') mudarAba('mercado');
  const painel = document.getElementById('painel-nova-compra');
  painel.classList.remove('oculto');

  if (modoEdicao) {
    const ativa = obterCompraAtiva();
    if (!ativa) return;
    editandoCompraId = ativa.id;
    document.getElementById('titulo-form-compra').textContent = 'Editar Orçamento / Mercado';
    document.getElementById('input-compra-mercado').value = ativa.local_mercado;
    document.getElementById('input-compra-data').value = ativa.data;
    document.getElementById('input-compra-orcamento').value = ativa.orcamento_limite;
  } else {
    editandoCompraId = null;
    document.getElementById('titulo-form-compra').textContent = 'Iniciar Nova Compra';
    document.getElementById('input-compra-mercado').value = '';
    document.getElementById('input-compra-data').value = hojeISO;
    document.getElementById('input-compra-orcamento').value = '';
  }
  document.getElementById('input-compra-mercado').focus();
}

document.getElementById('btn-abrir-nova-compra').addEventListener('click', () => abrirModalNovaCompra(false));
document.getElementById('btn-editar-compra-ativa').addEventListener('click', () => abrirModalNovaCompra(true));
document.getElementById('btn-fechar-nova-compra').addEventListener('click', () => {
  document.getElementById('painel-nova-compra').classList.add('oculto');
});

document.getElementById('form-nova-compra').addEventListener('submit', async (e) => {
  e.preventDefault();
  const local_mercado = document.getElementById('input-compra-mercado').value.trim();
  const data = document.getElementById('input-compra-data').value;
  const orcamento_limite = Number(document.getElementById('input-compra-orcamento').value) || 0;

  const btn = document.getElementById('btn-submit-compra');
  btn.disabled = true;

  try {
    if (editandoCompraId) {
      const { error } = await db
        .from('compras')
        .update({ local_mercado, data, orcamento_limite })
        .eq('id', editandoCompraId);
      if (error) throw error;
      mostrarToast('✅ Orçamento da compra atualizado!');
    } else {
      const { error } = await db
        .from('compras')
        .insert([{ local_mercado, data, orcamento_limite, status: 'em_andamento' }]);
      if (error) throw error;
      mostrarToast(`🛒 Compra iniciada em ${local_mercado}!`);
    }

    document.getElementById('painel-nova-compra').classList.add('oculto');
    editandoCompraId = null;
    await carregarDadosMercado();
  } catch (err) {
    mostrarToast('Erro ao salvar compra: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

// Autocomplete inteligente do produto (preenche corredor, unidade e preço do mês anterior)
function atualizarDatalistProdutos() {
  const datalist = document.getElementById('datalist-produtos');
  datalist.innerHTML = produtos
    .map((p) => `<option value="${escaparHTML(p.nome)}">${p.corredor} • Ref: ${formatarMoeda(p.preco_referencia)}</option>`)
    .join('');
}

document.getElementById('input-item-nome').addEventListener('input', (e) => {
  const nomeDigitado = e.target.value.trim().toLowerCase();
  const badgeRef = document.getElementById('info-preco-referencia-form');
  const prod = produtos.find((p) => p.nome.toLowerCase() === nomeDigitado);

  if (prod) {
    document.getElementById('select-item-corredor').value = prod.corredor;
    document.getElementById('select-item-unidade').value = prod.unidade;
    if (Number(prod.preco_referencia) > 0) {
      badgeRef.classList.remove('oculto');
      badgeRef.textContent = `Último preço: ${formatarMoeda(prod.preco_referencia)}${prod.ultimo_mercado ? ` (${prod.ultimo_mercado})` : ''}`;
      if (!document.getElementById('input-item-preco').value) {
        document.getElementById('input-item-preco').value = prod.preco_referencia;
      }
    } else {
      badgeRef.classList.add('oculto');
    }
  } else {
    badgeRef.classList.add('oculto');
  }
});

// Upload e compressão da foto da etiqueta
document.getElementById('input-item-foto').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) {
    fotoBase64Atual = null;
    document.getElementById('label-foto-status').textContent = 'Anexar foto';
    return;
  }

  try {
    document.getElementById('label-foto-status').textContent = 'Comprimindo...';
    fotoBase64Atual = await comprimirImagemBase64(file);
    document.getElementById('label-foto-status').textContent = 'Foto pronta ✅';
  } catch (err) {
    mostrarToast('Não foi possível processar a imagem.', 'erro');
    fotoBase64Atual = null;
    document.getElementById('label-foto-status').textContent = 'Anexar foto';
  }
});

// Adicionar item na compra ativa
document.getElementById('form-item-compra').addEventListener('submit', async (e) => {
  e.preventDefault();
  const ativa = obterCompraAtiva();
  if (!ativa) {
    mostrarToast('Inicie uma compra antes de adicionar itens.', 'erro');
    return;
  }

  const nome_item = document.getElementById('input-item-nome').value.trim();
  const quantidade = Number(document.getElementById('input-item-qtd').value) || 1;
  const unidade = document.getElementById('select-item-unidade').value;
  const preco_pago = Number(document.getElementById('input-item-preco').value) || 0;
  const corredor = document.getElementById('select-item-corredor').value;
  const comprado = document.getElementById('check-item-comprado').checked || preco_pago > 0;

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

    // Reseta formulário do item
    document.getElementById('input-item-nome').value = '';
    document.getElementById('input-item-qtd').value = '1';
    document.getElementById('input-item-preco').value = '';
    document.getElementById('check-item-comprado').checked = false;
    document.getElementById('input-item-foto').value = '';
    document.getElementById('label-foto-status').textContent = 'Anexar foto';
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

// Importar itens recorrentes do catálogo para a compra ativa
document.getElementById('btn-importar-recorrentes').addEventListener('click', async () => {
  const ativa = obterCompraAtiva();
  if (!ativa) return;

  const recorrentes = produtos.filter((p) => p.recorrente);
  if (recorrentes.length === 0) {
    mostrarToast('Nenhum item marcado como recorrente no Catálogo.', 'erro');
    return;
  }

  const itensAtuais = itensCompra.filter((i) => i.compra_id === ativa.id);
  const novos = recorrentes.filter(
    (p) => !itensAtuais.some((i) => i.nome_item.toLowerCase() === p.nome.toLowerCase())
  );

  if (novos.length === 0) {
    mostrarToast('Todos os itens recorrentes já estão nesta lista!');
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
    mostrarToast('Erro ao importar recorrentes: ' + error.message, 'erro');
    return;
  }

  mostrarToast(`🔁 ${novos.length} item(ns) recorrente(s) adicionado(s) à lista!`);
  await carregarDadosMercado();
});

// Ações inline nos itens do carrinho (Marcar pego, alterar Qtd, alterar Preço, Excluir)
async function alternarItemComprado(itemId, estadoAtual) {
  const { error } = await db
    .from('itens_compra')
    .update({ comprado: !estadoAtual })
    .eq('id', itemId);

  if (error) {
    mostrarToast('Erro ao atualizar item: ' + error.message, 'erro');
    return;
  }
  await carregarDadosMercado();
}

async function atualizarCampoItemCompra(itemId, campo, valor) {
  const num = Number(valor);
  if (isNaN(num) || num < 0) return;

  const payload = { [campo]: num };
  // Se digitou um preço unitário no corredor, marca automaticamente como pego no carrinho
  if (campo === 'preco_pago' && num > 0) {
    payload.comprado = true;
  }

  const { error } = await db
    .from('itens_compra')
    .update(payload)
    .eq('id', itemId);

  if (error) {
    mostrarToast('Erro ao atualizar valor: ' + error.message, 'erro');
    return;
  }
  await carregarDadosMercado();
}

async function anexarFotoItemExistente(itemId, file) {
  if (!file) return;
  try {
    const base64 = await comprimirImagemBase64(file);
    const { error } = await db
      .from('itens_compra')
      .update({ foto_etiqueta: base64 })
      .eq('id', itemId);
    if (error) throw error;
    mostrarToast('📷 Foto da etiqueta salva!');
    await carregarDadosMercado();
  } catch (err) {
    mostrarToast('Erro ao salvar foto: ' + err.message, 'erro');
  }
}

async function excluirItemCompra(itemId) {
  const { error } = await db.from('itens_compra').delete().eq('id', itemId);
  if (error) {
    mostrarToast('Erro ao remover item: ' + error.message, 'erro');
    return;
  }
  await carregarDadosMercado();
}

// Finalizar Compra + Atualizar Preços de Referência no Catálogo
document.getElementById('btn-concluir-compra').addEventListener('click', async () => {
  const ativa = obterCompraAtiva();
  if (!ativa) return;

  const itensDaCompra = itensCompra.filter((i) => i.compra_id === ativa.id);
  const pegos = itensDaCompra.filter((i) => i.comprado);
  const totalCarrinho = pegos.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);

  if (!confirm(
    `Finalizar compra em "${ativa.local_mercado}"?\n\n` +
    `Itens no carrinho: ${pegos.length}\n` +
    `Total gasto: ${formatarMoeda(totalCarrinho)}\n\n` +
    `Os preços pagos serão salvos como referência para a compra do próximo mês.`
  )) {
    return;
  }

  const btn = document.getElementById('btn-concluir-compra');
  btn.disabled = true;

  try {
    // Atualiza ou cria cada item comprado no catálogo de produtos
    for (const item of pegos) {
      if (Number(item.preco_pago) <= 0) continue;

      if (item.produto_id) {
        await db
          .from('produtos')
          .update({
            preco_referencia: Number(item.preco_pago),
            ultimo_mercado: ativa.local_mercado,
          })
          .eq('id', item.produto_id);
      } else {
        const existente = produtos.find((p) => p.nome.toLowerCase() === item.nome_item.toLowerCase());
        if (existente) {
          await db
            .from('produtos')
            .update({
              preco_referencia: Number(item.preco_pago),
              ultimo_mercado: ativa.local_mercado,
            })
            .eq('id', existente.id);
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
    }

    // Marca a compra como concluída
    const { error } = await db
      .from('compras')
      .update({
        status: 'concluida',
        concluida_em: new Date().toISOString(),
      })
      .eq('id', ativa.id);

    if (error) throw error;

    mostrarToast('🎉 Compra finalizada e preços atualizados para o próximo mês!');
    await carregarDadosMercado();
    mudarAba('mercado-historico');
  } catch (err) {
    mostrarToast('Erro ao finalizar compra: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

// Renderização do Carrinho, Orçamento e Corredores
function renderizarModuloMercado() {
  const ativa = obterCompraAtiva();
  const badgeSidebar = document.getElementById('badge-qtd-carrinho');

  if (!ativa) {
    badgeSidebar.textContent = '0';
    document.getElementById('bloco-sem-compra').classList.remove('oculto');
    document.getElementById('bloco-compra-ativa').classList.add('oculto');
    return;
  }

  document.getElementById('bloco-sem-compra').classList.add('oculto');
  document.getElementById('bloco-compra-ativa').classList.remove('oculto');

  const itensDaCompra = itensCompra.filter((i) => i.compra_id === ativa.id);
  const pegos = itensDaCompra.filter((i) => i.comprado);
  badgeSidebar.textContent = pegos.length;

  // Regras de cálculo:
  // Subtotal = quantidade * preco_pago
  // Total da compra = soma dos subtotais dos itens marcados como comprados
  // Saldo restante = orcamento_limite - total_da_compra
  const totalCarrinho = pegos.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
  const totalPrevistoLista = itensDaCompra.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
  const limite = Number(ativa.orcamento_limite) || 0;
  const saldo = limite - totalCarrinho;

  document.getElementById('compra-ativa-mercado').textContent = ativa.local_mercado;
  document.getElementById('compra-ativa-data').textContent = `Data: ${formatarDataCompletaBR(ativa.data)} • ${pegos.length} de ${itensDaCompra.length} itens no carrinho`;
  document.getElementById('orcamento-limite-val').textContent = formatarMoeda(limite);
  document.getElementById('orcamento-carrinho-val').textContent = formatarMoeda(totalCarrinho);
  document.getElementById('orcamento-lista-total-val').textContent = `Previsto c/ lista: ${formatarMoeda(totalPrevistoLista)}`;

  const saldoEl = document.getElementById('orcamento-saldo-val');
  saldoEl.textContent = formatarMoeda(saldo);
  saldoEl.style.color = saldo < 0 ? 'var(--danger)' : 'var(--success)';

  const pct = limite > 0 ? Math.round((totalCarrinho / limite) * 100) : 0;
  const barra = document.getElementById('orcamento-barra-fill');
  const alertaBox = document.getElementById('alerta-orcamento-box');
  document.getElementById('orcamento-pct-pill').textContent = `${pct}%`;
  barra.style.width = `${Math.min(pct, 100)}%`;

  if (limite > 0 && pct >= 100) {
    barra.style.background = 'var(--danger)';
    alertaBox.className = 'alerta-orcamento estourado';
    alertaBox.textContent = `🚨 Orçamento ultrapassado em ${formatarMoeda(Math.abs(saldo))}!`;
  } else if (limite > 0 && pct >= 80) {
    barra.style.background = '#f59e0b';
    alertaBox.className = 'alerta-orcamento atencao';
    alertaBox.textContent = `⚠️ Atenção: você já utilizou ${pct}% do seu teto de gastos (${formatarMoeda(saldo)} restantes).`;
  } else {
    barra.style.background = 'linear-gradient(90deg, #10b981, #34d399)';
    alertaBox.className = 'alerta-orcamento oculto';
  }

  // Chips de filtros por corredor
  const corredoresPresentes = [...new Set(itensDaCompra.map((i) => i.corredor))];
  const containerCorredores = document.getElementById('filtros-corredor-mercado');
  containerCorredores.innerHTML =
    `<button type="button" class="pill-filtro ${filtroCorredorMercado === 'todos' ? 'active' : ''}" onclick="selecionarCorredorMercado('todos')">✨ Todos (${itensDaCompra.length})</button>` +
    corredoresPresentes.map((c) => {
      const qtdC = itensDaCompra.filter((i) => i.corredor === c).length;
      const icone = CORREDORES_ICONES[c] || '📦';
      return `<button type="button" class="pill-filtro ${filtroCorredorMercado === c ? 'active' : ''}" onclick="selecionarCorredorMercado('${escaparHTML(c)}')">${icone} ${escaparHTML(c)} (${qtdC})</button>`;
    }).join('');

  // Filtra itens
  const filtrados = itensDaCompra.filter((i) => {
    if (filtroStatusMercado === 'pendentes' && i.comprado) return false;
    if (filtroStatusMercado === 'comprados' && !i.comprado) return false;
    if (filtroCorredorMercado !== 'todos' && i.corredor !== filtroCorredorMercado) return false;
    if (buscaMercado && !i.nome_item.toLowerCase().includes(buscaMercado)) return false;
    return true;
  });

  const listaContainer = document.getElementById('lista-itens-mercado');
  if (filtrados.length === 0) {
    listaContainer.innerHTML = '<p class="vazio card">Nenhum item na lista com esse filtro. Adicione produtos acima!</p>';
    return;
  }

  // Agrupa por corredor
  const gruposPorCorredor = {};
  filtrados.forEach((item) => {
    const corr = item.corredor || 'Outros';
    if (!gruposPorCorredor[corr]) gruposPorCorredor[corr] = [];
    gruposPorCorredor[corr].push(item);
  });

  listaContainer.innerHTML = Object.entries(gruposPorCorredor)
    .map(([corredor, itensGrupo]) => {
      const icone = CORREDORES_ICONES[corredor] || '📦';
      const subtotalCorredor = itensGrupo.reduce(
        (acc, it) => acc + Number(it.quantidade) * Number(it.preco_pago),
        0
      );

      const linhasHTML = itensGrupo.map((it) => {
        const subtotalItem = Number(it.quantidade) * Number(it.preco_pago);
        const precoAnt = Number(it.preco_anterior) || 0;
        const precoAtual = Number(it.preco_pago) || 0;

        let badgeVariacao = '';
        if (precoAnt > 0 && precoAtual > 0) {
          const diffPct = Math.round(((precoAtual - precoAnt) / precoAnt) * 100);
          if (diffPct < 0) {
            badgeVariacao = `<span class="diff-barato">📉 ${Math.abs(diffPct)}% mais barato (era ${formatarMoeda(precoAnt)})</span>`;
          } else if (diffPct > 0) {
            badgeVariacao = `<span class="diff-caro">📈 +${diffPct}% mais caro (era ${formatarMoeda(precoAnt)})</span>`;
          } else {
            badgeVariacao = `<span class="diff-igual">Mesmo preço (${formatarMoeda(precoAnt)})</span>`;
          }
        } else if (precoAnt > 0) {
          badgeVariacao = `<span class="diff-igual">Ref. mês passado: ${formatarMoeda(precoAnt)}</span>`;
        }

        const btnFotoHTML = it.foto_etiqueta
          ? `<button type="button" class="btn-acao" onclick="abrirModalFoto('${it.foto_etiqueta}', '${escaparHTML(it.nome_item)} • ${formatarMoeda(precoAtual)}')" title="Ver foto da etiqueta">🖼️</button>`
          : `<label class="btn-acao" title="Tirar/anexar foto da etiqueta" style="cursor:pointer;">📷<input type="file" accept="image/*" capture="environment" class="oculto" onchange="anexarFotoItemExistente(${it.id}, this.files[0])" /></label>`;

        return `
          <div class="item-mercado-row ${it.comprado ? 'pegou' : ''}">
            <div class="item-mercado-esq">
              <input
                type="checkbox"
                class="check-tarefa"
                ${it.comprado ? 'checked' : ''}
                onchange="alternarItemComprado(${it.id}, ${it.comprado})"
                title="Marcar como colocado no carrinho"
              />
              <div class="item-mercado-info">
                <span class="item-mercado-nome">${escaparHTML(it.nome_item)}</span>
                <div class="item-mercado-badges">
                  <span class="badge-info">${formatarQtd(it.quantidade)} ${escaparHTML(it.unidade)}</span>
                  ${badgeVariacao}
                </div>
              </div>
            </div>

            <div class="item-mercado-controles">
              <div class="controle-inline">
                <label>Qtd (${escaparHTML(it.unidade)})</label>
                <input
                  type="number"
                  class="input-mini"
                  step="0.001"
                  min="0.001"
                  value="${it.quantidade}"
                  onchange="atualizarCampoItemCompra(${it.id}, 'quantidade', this.value)"
                />
              </div>

              <div class="controle-inline">
                <label>Preço Unit. (R$)</label>
                <input
                  type="number"
                  class="input-mini input-mini-preco"
                  step="0.01"
                  min="0"
                  value="${it.preco_pago}"
                  onchange="atualizarCampoItemCompra(${it.id}, 'preco_pago', this.value)"
                />
              </div>

              <div class="item-subtotal-box">
                <span>Subtotal</span>
                <strong>${formatarMoeda(subtotalItem)}</strong>
              </div>

              ${btnFotoHTML}
              <button type="button" class="btn-acao btn-excluir" onclick="excluirItemCompra(${it.id})" title="Remover">🗑️</button>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="corredor-grupo">
          <div class="corredor-header">
            <span>${icone} ${escaparHTML(corredor)}</span>
            <span class="corredor-subtotal">${itensGrupo.length} item(ns) • ${formatarMoeda(subtotalCorredor)}</span>
          </div>
          <div class="corredor-itens">${linhasHTML}</div>
        </div>
      `;
    })
    .join('');
}

function selecionarCorredorMercado(corredor) {
  filtroCorredorMercado = corredor;
  renderizarModuloMercado();
}

document.getElementById('input-busca-mercado').addEventListener('input', (e) => {
  buscaMercado = e.target.value.trim().toLowerCase();
  renderizarModuloMercado();
});

document.querySelectorAll('#filtros-status-mercado .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filtros-status-mercado .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filtroStatusMercado = btn.dataset.status;
    renderizarModuloMercado();
  });
});

// =========================================================
// MÓDULO 3: HISTÓRICO DE COMPRAS & COMPARAÇÃO DE PREÇOS
// =========================================================
function renderizarHistoricoMercado() {
  const concluidas = compras.filter((c) => c.status === 'concluida');
  const mesAtualPrefixo = hojeISO.slice(0, 7); // YYYY-MM

  let gastoMes = 0;
  let gastoTotalGeral = 0;

  const comprasComTotais = concluidas.map((c) => {
    const itens = itensCompra.filter((i) => i.compra_id === c.id && i.comprado);
    const total = itens.reduce((acc, i) => acc + Number(i.quantidade) * Number(i.preco_pago), 0);
    gastoTotalGeral += total;
    if (c.data && c.data.startsWith(mesAtualPrefixo)) {
      gastoMes += total;
    }
    return { ...c, itens, total };
  });

  const ticketMedio = concluidas.length > 0 ? gastoTotalGeral / concluidas.length : 0;

  document.getElementById('kpi-mercado-mes').textContent = formatarMoeda(gastoMes);
  document.getElementById('kpi-mercado-compras').textContent = concluidas.length;
  document.getElementById('kpi-mercado-ticket').textContent = formatarMoeda(ticketMedio);

  // Popular select do comparador de preços com produtos já comprados
  const nomesComprados = [...new Set(
    itensCompra
      .filter((i) => i.comprado && Number(i.preco_pago) > 0)
      .map((i) => i.nome_item)
  )].sort((a, b) => a.localeCompare(b));

  const selectComp = document.getElementById('select-produto-comparacao');
  const valorAnteriorSelect = selectComp.value;
  selectComp.innerHTML = nomesComprados.length === 0
    ? '<option value="">Finalize uma compra para comparar preços</option>'
    : nomesComprados.map((n) => `<option value="${escaparHTML(n)}">${escaparHTML(n)}</option>`).join('');

  if (valorAnteriorSelect && nomesComprados.includes(valorAnteriorSelect)) {
    selectComp.value = valorAnteriorSelect;
  }

  renderizarComparacaoProduto(selectComp.value);

  // Lista de compras anteriores
  const histContainer = document.getElementById('lista-compras-historico');
  if (comprasComTotais.length === 0) {
    histContainer.innerHTML = '<p class="vazio">Nenhuma compra finalizada ainda.</p>';
    return;
  }

  histContainer.innerHTML = comprasComTotais.map((c) => {
    const expandida = comprasHistoricoExpandidas.has(c.id);
    const diffOrcamento = Number(c.orcamento_limite) - c.total;

    const detalhesHTML = expandida
      ? `
        <div class="compra-hist-detalhes">
          ${c.itens.map((it) => `
            <div class="compra-hist-linha">
              <span>${escaparHTML(it.nome_item)} (${formatarQtd(it.quantidade)} ${escaparHTML(it.unidade)} × ${formatarMoeda(it.preco_pago)})</span>
              <div style="display:flex;align-items:center;gap:8px;">
                ${it.foto_etiqueta ? `<button type="button" class="btn-acao" onclick="abrirModalFoto('${it.foto_etiqueta}', '${escaparHTML(it.nome_item)}')" title="Ver foto">🖼️</button>` : ''}
                <strong>${formatarMoeda(Number(it.quantidade) * Number(it.preco_pago))}</strong>
              </div>
            </div>
          `).join('')}
        </div>
      `
      : '';

    return `
      <div class="compra-hist-card">
        <div class="compra-hist-topo">
          <div>
            <strong>🏪 ${escaparHTML(c.local_mercado)}</strong>
            <p class="texto-suave">📅 ${formatarDataCompletaBR(c.data)} • ${c.itens.length} itens • Orçamento: ${formatarMoeda(c.orcamento_limite)}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="${diffOrcamento >= 0 ? 'diff-barato' : 'diff-caro'}">
              Total: ${formatarMoeda(c.total)}
            </span>
            <button type="button" class="btn-secondary" onclick="alternarDetalhesCompraHist(${c.id})">
              ${expandida ? '▲ Ocultar itens' : '▼ Ver itens'}
            </button>
            <button type="button" class="btn-secondary" onclick="reaproveitarCompra(${c.id})" title="Criar nova lista com estes itens">
              🔄 Repetir lista
            </button>
          </div>
        </div>
        ${detalhesHTML}
      </div>
    `;
  }).join('');
}

function alternarDetalhesCompraHist(compraId) {
  if (comprasHistoricoExpandidas.has(compraId)) comprasHistoricoExpandidas.delete(compraId);
  else comprasHistoricoExpandidas.add(compraId);
  renderizarHistoricoMercado();
}

async function reaproveitarCompra(compraId) {
  if (obterCompraAtiva()) {
    mostrarToast('Já existe uma compra em andamento. Finalize-a antes de repetir outra lista.', 'erro');
    mudarAba('mercado');
    return;
  }

  const compraOrigem = compras.find((c) => c.id === compraId);
  if (!compraOrigem) return;

  const itensOrigem = itensCompra.filter((i) => i.compra_id === compraId);
  const { data: novaCompra, error } = await db
    .from('compras')
    .insert([{
      local_mercado: compraOrigem.local_mercado,
      data: hojeISO,
      orcamento_limite: compraOrigem.orcamento_limite,
      status: 'em_andamento',
    }])
    .select()
    .single();

  if (error || !novaCompra) {
    mostrarToast('Erro ao criar nova compra.', 'erro');
    return;
  }

  if (itensOrigem.length > 0) {
    const novosItens = itensOrigem.map((i) => {
      const prodAtual = produtos.find((p) => p.nome.toLowerCase() === i.nome_item.toLowerCase());
      const refAtual = prodAtual ? Number(prodAtual.preco_referencia) : Number(i.preco_pago);
      return {
        compra_id: novaCompra.id,
        produto_id: prodAtual ? prodAtual.id : i.produto_id,
        nome_item: i.nome_item,
        corredor: i.corredor,
        unidade: i.unidade,
        quantidade: i.quantidade,
        preco_pago: refAtual,
        preco_anterior: refAtual > 0 ? refAtual : null,
        comprado: false,
      };
    });
    await db.from('itens_compra').insert(novosItens);
  }

  mostrarToast('🔄 Lista copiada para uma nova compra!');
  await carregarDadosMercado();
  mudarAba('mercado');
}

function renderizarComparacaoProduto(nomeProduto) {
  const tabelaWrap = document.getElementById('tabela-comparacao-produto');
  if (!nomeProduto) {
    tabelaWrap.innerHTML = '';
    if (chartPrecoProduto) chartPrecoProduto.destroy();
    return;
  }

  const registros = itensCompra
    .filter((i) => i.comprado && Number(i.preco_pago) > 0 && i.nome_item.toLowerCase() === nomeProduto.toLowerCase())
    .map((i) => {
      const compra = compras.find((c) => c.id === i.compra_id);
      return {
        data: compra ? compra.data : hojeISO,
        mercado: compra ? compra.local_mercado : 'Mercado',
        preco: Number(i.preco_pago),
        qtd: Number(i.quantidade),
        unidade: i.unidade,
      };
    })
    .sort((a, b) => a.data.localeCompare(b.data));

  if (registros.length === 0) {
    tabelaWrap.innerHTML = '<p class="texto-suave">Sem registros pagos para este item.</p>';
    return;
  }

  tabelaWrap.innerHTML = `
    <table class="tabela-precos">
      <thead>
        <tr>
          <th>Data</th>
          <th>Mercado</th>
          <th>Qtd</th>
          <th>Preço Unitário</th>
          <th>Variação</th>
        </tr>
      </thead>
      <tbody>
        ${registros.map((r, idx) => {
          let varTexto = '—';
          if (idx > 0) {
            const ant = registros[idx - 1].preco;
            const diff = Math.round(((r.preco - ant) / ant) * 100);
            varTexto = diff < 0
              ? `<span class="diff-barato">${diff}%</span>`
              : diff > 0
                ? `<span class="diff-caro">+${diff}%</span>`
                : '0%';
          }
          return `
            <tr>
              <td>${formatarDataCompletaBR(r.data)}</td>
              <td><strong>${escaparHTML(r.mercado)}</strong></td>
              <td>${formatarQtd(r.qtd)} ${escaparHTML(r.unidade)}</td>
              <td><strong>${formatarMoeda(r.preco)}</strong></td>
              <td>${varTexto}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  `;

  if (typeof Chart === 'undefined') return;
  const escuro = document.body.classList.contains('dark');
  const corTexto = escuro ? '#cbd5e1' : '#475569';
  const corGrade = escuro ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';

  if (chartPrecoProduto) chartPrecoProduto.destroy();
  chartPrecoProduto = new Chart(document.getElementById('chart-preco-produto').getContext('2d'), {
    type: 'line',
    data: {
      labels: registros.map((r) => `${formatarDataBR(r.data)} (${r.mercado})`),
      datasets: [{
        label: `Preço Unitário (${nomeProduto})`,
        data: registros.map((r) => r.preco),
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.18)',
        fill: true,
        tension: 0.25,
        pointRadius: 5,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { ticks: { color: corTexto }, grid: { display: false } },
        y: { ticks: { color: corTexto }, grid: { color: corGrade } },
      },
      plugins: { legend: { display: false } },
    },
  });
}

document.getElementById('select-produto-comparacao').addEventListener('change', (e) => {
  renderizarComparacaoProduto(e.target.value);
});

// =========================================================
// MÓDULO 4: CATÁLOGO BASE DE PRODUTOS
// =========================================================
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
      mostrarToast('✏️ Produto atualizado no catálogo!');
    } else {
      const { error } = await db.from('produtos').insert([payload]);
      if (error) throw error;
      mostrarToast(`📦 ${payload.nome} salvo no catálogo!`);
    }

    resetarFormCatalogo();
    await carregarDadosMercado();
  } catch (err) {
    mostrarToast('Erro ao salvar produto: ' + err.message, 'erro');
  } finally {
    btn.disabled = false;
  }
});

function iniciarEdicaoProduto(id) {
  const prod = produtos.find((p) => p.id === id);
  if (!prod) return;

  editandoProdutoId = id;
  document.getElementById('input-prod-nome').value = prod.nome;
  document.getElementById('select-prod-corredor').value = prod.corredor;
  document.getElementById('select-prod-unidade').value = prod.unidade;
  document.getElementById('input-prod-preco').value = prod.preco_referencia;
  document.getElementById('input-prod-estoque').value = prod.estoque_minimo;
  document.getElementById('input-prod-mercado').value = prod.ultimo_mercado || '';
  document.getElementById('check-prod-recorrente').checked = Boolean(prod.recorrente);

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
  const prod = produtos.find((p) => p.id === id);
  if (!prod || !confirm(`Remover "${prod.nome}" do catálogo base?`)) return;
  const { error } = await db.from('produtos').delete().eq('id', id);
  if (error) {
    mostrarToast('Erro ao excluir produto: ' + error.message, 'erro');
    return;
  }
  mostrarToast('🗑️ Produto removido do catálogo.');
  await carregarDadosMercado();
}

async function enviarProdutoParaCompraAtiva(id) {
  const ativa = obterCompraAtiva();
  if (!ativa) {
    mostrarToast('Inicie uma compra na aba Carrinho & Lista primeiro.', 'erro');
    mudarAba('mercado');
    return;
  }

  const prod = produtos.find((p) => p.id === id);
  if (!prod) return;

  const { error } = await db.from('itens_compra').insert([{
    compra_id: ativa.id,
    produto_id: prod.id,
    nome_item: prod.nome,
    corredor: prod.corredor,
    unidade: prod.unidade,
    quantidade: Number(prod.estoque_minimo) > 0 ? Number(prod.estoque_minimo) : 1,
    preco_pago: Number(prod.preco_referencia) || 0,
    preco_anterior: Number(prod.preco_referencia) > 0 ? Number(prod.preco_referencia) : null,
    comprado: false,
  }]);

  if (error) {
    mostrarToast('Erro ao adicionar na lista: ' + error.message, 'erro');
    return;
  }

  mostrarToast(`🛒 ${prod.nome} enviado para a lista atual!`);
  await carregarDadosMercado();
}

function renderizarCatalogoProdutos() {
  const container = document.getElementById('lista-produtos-catalogo');
  const filtrados = produtos.filter((p) => {
    if (filtroCorredorCatalogo !== 'todos' && p.corredor !== filtroCorredorCatalogo) return false;
    if (buscaCatalogo && !p.nome.toLowerCase().includes(buscaCatalogo)) return false;
    return true;
  });

  if (filtrados.length === 0) {
    container.innerHTML = '<p class="vazio">Nenhum produto encontrado no catálogo.</p>';
    return;
  }

  container.innerHTML = filtrados.map((p) => {
    const icone = CORREDORES_ICONES[p.corredor] || '📦';
    return `
      <div class="produto-cat-card">
        <div>
          <strong>${escaparHTML(p.nome)}</strong>
          <div class="tarefa-meta">
            <span class="badge-info">${icone} ${escaparHTML(p.corredor)}</span>
            <span class="badge-info">Ref: <strong>${formatarMoeda(p.preco_referencia)}</strong> / ${escaparHTML(p.unidade)}</span>
            ${p.ultimo_mercado ? `<span class="badge-info">🏪 ${escaparHTML(p.ultimo_mercado)}</span>` : ''}
            ${p.recorrente ? '<span class="badge-info badge-recorrencia">🔁 Recorrente</span>' : ''}
          </div>
        </div>
        <div class="tarefa-acoes">
          <button type="button" class="btn-secondary" onclick="enviarProdutoParaCompraAtiva(${p.id})" title="Adicionar na compra atual">+ Lista</button>
          <button type="button" class="btn-acao" onclick="iniciarEdicaoProduto(${p.id})" title="Editar">✏️</button>
          <button type="button" class="btn-acao btn-excluir" onclick="excluirProdutoCatalogo(${p.id})" title="Excluir">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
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
// EVENTOS DE FILTROS DE TAREFAS, TEMA E REALTIME
// =========================================================
document.getElementById('input-busca-afazeres').addEventListener('input', (e) => {
  buscaAfazeres = e.target.value.trim().toLowerCase();
  renderizarAfazeres();
});

document.querySelectorAll('#filtros-status-afazeres .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#filtros-status-afazeres .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filtroStatusAfazeres = btn.dataset.status;
    renderizarAfazeres();
  });
});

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

function aplicarTema(modo) {
  const escuro = modo === 'dark';
  document.body.classList.toggle('dark', escuro);
  document.getElementById('icone-tema').textContent = escuro ? '☀️' : '🌙';
  document.getElementById('texto-tema').textContent = escuro ? 'Modo claro' : 'Modo escuro';

  if (abaAtual === 'estatisticas') renderizarEstatisticas();
  if (abaAtual === 'mercado-historico') {
    renderizarComparacaoProduto(document.getElementById('select-produto-comparacao').value);
  }
}

aplicarTema(localStorage.getItem('tema-tarefas') || 'light');

document.getElementById('btn-tema').addEventListener('click', () => {
  const novoModo = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('tema-tarefas', novoModo);
  aplicarTema(novoModo);
});

// Supabase Realtime (Tarefas + Mercado)
let timerRealtime = null;
function iniciarRealtime() {
  const agendar = () => {
    clearTimeout(timerRealtime);
    timerRealtime = setTimeout(() => {
      recarregarTudo().catch(console.error);
    }, 300);
  };

  db.channel('casa-mercado-realtime')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tarefas' }, agendar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'subtarefas' }, agendar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'membros' }, agendar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categorias' }, agendar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'produtos' }, agendar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'compras' }, agendar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'itens_compra' }, agendar)
    .subscribe((status) => {
      document.getElementById('badge-realtime').classList.toggle('oculto', status !== 'SUBSCRIBED');
    });
}

// Inicialização
(async function iniciar() {
  try {
    if (!window.supabase) throw new Error('Biblioteca do Supabase não carregou.');
    await recarregarTudo();
    iniciarRealtime();
  } catch (erro) {
    statusConexaoEl.textContent = 'Erro de conexão';
    statusConexaoEl.style.color = '#dc2626';
    console.error(erro);
  }
})();