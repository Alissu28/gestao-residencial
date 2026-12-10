# 🏠 Casa em Ordem

Aplicativo web responsivo (**PWA**) *mobile-first* para gerenciamento colaborativo da casa em tempo real — reunindo **rotina doméstica**, **compras de mercado com orçamento** e **gestão financeira familiar** em um único lugar, desenvolvido com **HTML5, CSS3 e JavaScript puro** integrado a um banco de dados relacional **PostgreSQL no Supabase**.

---

## ✨ Funcionalidades

### 🎛️ Cockpit da Casa (Visão Geral)
- **Painel financeiro consolidado:** exibe o saldo total das contas bancárias/carteiras, receitas e despesas do mês atual em destaque.
- **Ritmo da casa:** indicador circular de progresso das tarefas, resumo de pendências/atrasos e placar semanal dos moradores.
- **Três pilares lado a lado:** acesso imediato às próximas tarefas, resumo da compra de mercado em andamento e contas financeiras a vencer.
- **Ação rápida (`+`):** menu unificado (*bottom sheet* no celular, modal no desktop) para registrar tarefas, despesas, receitas ou iniciar uma compra de mercado de qualquer tela.

### 📋 Tarefas & Rotina
- **Afazeres (Pendentes):**
  - Atribuição por morador com identificação visual por cores, data prevista, cômodo e turno (*Manhã*, *Tarde*, *Noite* ou *Qualquer hora*).
  - **Alertas de atraso:** destaque automático para tarefas pendentes com data anterior ao dia atual.
  - **Troca rápida em 1 toque:** clique na etiqueta do responsável dentro do cartão para reatribuir a tarefa sem abrir o formulário de edição.
  - **Subtarefas (Checklist):** divisão de tarefas maiores em etapas com contador de progresso.
  - **Observações:** campo de notas em cada tarefa (ex.: *"usar desinfetante neutro"*).
  - **Pontos por esforço:** cada tarefa vale **1, 2, 3 ou 5 pontos**; o placar semanal (`placar_semanal`) soma os pontos dos últimos 7 dias para tornar a divisão mais justa.
  - **Filtros dinâmicos:** busca textual, filtros por morador com contador de pendências, por cômodo e por status (*Todas*, *Atrasadas*, *Hoje*).
- **🔁 Repetição automática e Rodízio:**
  - Ao concluir uma tarefa recorrente, a próxima ocorrência (com suas subtarefas) é criada automaticamente nas modalidades **Diária**, **Semanal** (7 dias), **Quinzenal** (14 dias), **Mensal** ou **Dias da semana específicos** (Dom a Sáb).
  - **⚖️ Rodízio:** a cada repetição a tarefa alterna automaticamente para o próximo morador cadastrado.
  - Desmarcar e concluir novamente **não** gera duplicidade (`recorrencia_gerada`).
- **🗓️ Semana:**
  - Grade de 7 dias com navegação entre semanas (*Anterior*, *Hoje*, *Próxima*) e reagendamento rápido (`◀` / `▶`) diretamente no cartão.
  - Tarefas atrasadas ficam agrupadas na coluna de hoje.
- **✅ Concluídos:**
  - Histórico com as **10 tarefas finalizadas mais recentes**, mostrando quem concluiu, data/hora, pontos e opção de carregar mais (`+10`) ou limpar o histórico.
  - Pesquisa por **nome**, **cômodo** ou **quem realizou**.
- **📊 Indicadores (Estatísticas e Gráficos):**
  - KPIs de pendentes, concluídas, atrasadas e entregas dos últimos 7 dias.
  - Gráficos (**Chart.js**): status geral (rosca), divisão por pessoa (barras empilhadas), ritmo semanal (barras) e barras de progresso por cômodo.

### 🛒 Mercado & Compras
- **Carrinho & Lista com Orçamento:**
  - Criação de compras por supermercado e data com **teto de gastos (orçamento)**, acompanhando em tempo real o total já no carrinho, o total previsto da lista e o saldo restante.
  - **Alertas de orçamento:** barra de progresso muda de cor e exibe aviso ao atingir **80%** e **100%** do teto definido.
  - **Organização por corredor:** itens agrupados automaticamente por seção (*Hortifruti*, *Açougue*, *Padaria & Frios*, *Mercearia*, *Bebidas*, *Limpeza*, *Higiene*, *Pets*, *Outros*) com subtotal por corredor.
  - **Stepper e comparação na hora:** ajuste rápido de quantidade (`−` / `+`), preço unitário, variação percentual em relação ao preço anterior (`📉` / `📈`) e anexo de **foto da etiqueta** comprimida automaticamente no navegador.
  - **Integração com o Financeiro:** ao finalizar a compra, os preços de referência do catálogo são atualizados e o app oferece lançar o valor total diretamente como despesa no módulo financeiro.
- **🧾 Histórico & Preços:**
  - KPIs de gasto mensal no mercado, total de idas e ticket médio.
  - Gráfico de linha (**Chart.js**) e tabela comparativa mostrando a evolução de preço de qualquer produto entre mercados e datas, além da opção de **repetir compras anteriores** em 1 clique.
- **📦 Catálogo Base:**
  - Cadastro de produtos com unidade de medida (`un`, `kg`, `g`, `L`, `ml`, `pct`, `cx`), preço de referência, quantidade padrão e marcação de **itens recorrentes** (importáveis com 1 clique para a lista ativa).

### 💳 Gestão Financeira
- **Navegação mensal:** seletor de mês de referência (`YYYY-MM`) para analisar o passado, o mês atual e lançamentos futuros.
- **Visão Geral:**
  - KPIs de **Receitas do Mês**, **Despesas do Mês**, **Balanço Mensal** e **Contas a Pagar / Pendente**.
  - Gráficos (**Chart.js**): *Despesas por Categoria* (rosca) e *Fluxo dos Últimos 6 Meses* (receitas × despesas).
- **Lançamentos:**
  - Cadastro e edição de receitas e despesas com vinculação a conta/cartão, categoria financeira, morador responsável e status (*Pago/Recebido*, *Pendente*, *Atrasado*) alternável em 1 clique.
  - **Parcelamento automático:** informe de `1` a `48` parcelas e o app gera todos os lançamentos mensais subsequentes (`1/N`, `2/N`...).
  - Filtros por busca textual, tipo (*Todos*, *Receitas*, *Despesas*, *Pendentes*), conta/cartão e categoria.
- **Contas & Cartões:**
  - Cadastro de **Contas Correntes/Digitais**, **Carteiras** (com cálculo automático de saldo inicial + movimentações pagas) e **Cartões de Crédito** (com limite, dia de fechamento, dia de vencimento e barra de consumo da fatura mensal).
- **Metas:**
  - Definição de limites mensais de gasto por categoria de despesa (`metas_financeiras`) com acompanhamento percentual em tempo real.

### ⚙️ Ajustes, Privacidade e Experiência
- **Login com e-mail e senha:** acesso restrito aos moradores cadastrados no Supabase Auth (cadastro público desativado), com dados protegidos por **Row Level Security (RLS)** para usuários autenticados. O morador é identificado automaticamente pelo e-mail vinculado em *Ajustes*.
- **Gestão da Casa:** cadastro de moradores (com cor e e-mail de login), cômodos e categorias financeiras personalizadas.
- **Modo Privacidade (👁️):** botão no topo para ocultar/desfocar todos os valores monetários na tela.
- **Sincronização ao vivo (Supabase Realtime)** entre todos os aparelhos conectados.
- **Lembretes locais:** notificação diária no horário configurado com o resumo das tarefas do dia e atrasadas.
- **Tema claro/escuro** e **PWA instalável**: o Service Worker usa estratégia *rede primeiro* para os arquivos do app (com cache como reserva offline) e não intercepta as chamadas ao Supabase, que são sempre ao vivo.

> **Limitação dos lembretes:** as notificações são disparadas localmente pelo navegador/PWA, funcionando enquanto o app estiver aberto ou em segundo plano. Para alertas com o app totalmente fechado, é necessário configurar *Web Push* no servidor (como uma Edge Function agendada no Supabase). No iOS/iPhone, as notificações exigem que o app esteja adicionado à Tela de Início.

---

## 🚀 Como configurar

### 1. Banco de dados (Supabase)
1. Crie um projeto em [supabase.com](https://supabase.com/) (ou abra o existente).
2. No **SQL Editor**, cole o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e execute. O script é idempotente (`if not exists`) e pode ser rodado de novo sem perder dados.
   - Cria as tabelas da rotina (`membros`, `categorias`, `tarefas`, `subtarefas`), a view `placar_semanal`, as políticas RLS e habilita o Realtime.

> ⚠️ **Tabelas dos módulos Mercado e Finanças:** o app também usa `compras`, `itens_compra`, `produtos`, `contas_financeiras`, `lancamentos_financeiros`, `categorias_financeiras` e `metas_financeiras`. O `schema.sql` deste repositório ainda **não** contém a definição completa dessas tabelas — elas precisam existir no projeto Supabase (com RLS e Realtime habilitados) para esses módulos funcionarem.
3. Em `app.js`, confira `SUPABASE_URL` e `SUPABASE_KEY` (chave pública *publishable/anon*, segura para uso no cliente pois o acesso é protegido via RLS).

### 2. Login (Supabase Auth)
1. Em **Authentication → Sign In / Providers**, mantenha **Email** ativo e **desative "Allow new users to sign up"** para permitir acesso apenas aos moradores cadastrados.
2. Em **Authentication → Users → Add user → Create new user**, crie cada morador com e-mail e senha (marque *Auto Confirm User*). O app não tem tela de cadastro nem de recuperação de senha: a troca de senha é feita pelo painel do Supabase.
3. Em **Authentication → URL Configuration**, configure o endereço de produção (`https://alissu28.github.io/gestao-residencial/`) em **Site URL** e em **Redirect URLs**.
4. No app, em **Ajustes → Moradores da Casa**, cadastre cada morador com o respectivo e-mail de login para identificação automática.

### 3. Publicação (GitHub Pages)
Em **Settings → Pages** do repositório, selecione *Deploy from a branch*, branch `main` e pasta `/ (root)`.

---

## 🛠️ Tecnologias Utilizadas

- **Frontend:** HTML5, CSS3 (Grid, Flexbox, Variáveis CSS, Glassmorphism & Bottom Sheets), JavaScript (ES6+)
- **Ícones:** [Lucide Icons](https://lucide.dev/)
- **Gráficos:** [Chart.js](https://www.chartjs.org/)
- **Backend / Banco de Dados:** [Supabase](https://supabase.com/) (PostgreSQL, PostgREST, Auth, Row Level Security e Realtime) via `supabase-js` v2
- **PWA:** Web App Manifest + Service Worker
- **Hospedagem:** GitHub Pages

---

## 📁 Estrutura do Projeto

```text
gestao-residencial/
├── index.html          # Estrutura dos módulos (Cockpit, Tarefas, Mercado, Finanças, Ajustes) e bottom sheets
├── style.css           # Design tokens (Alabaster & Obsidian Luxe), layout responsivo e temas claro/escuro
├── app.js              # Lógica da aplicação, Auth (e-mail + senha), CRUD, Realtime, gráficos e lembretes
├── sw.js               # Service worker (rede primeiro, cache como reserva offline)
├── manifest.json       # Configurações de PWA para instalação no celular e desktop
├── icons/              # Ícones do app (PNG, SVG e apple-touch-icon)
├── supabase/
│   └── schema.sql      # Tabelas da rotina, view placar_semanal, segurança (RLS) e Realtime
├── LICENSE
└── README.md