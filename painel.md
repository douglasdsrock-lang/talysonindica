# Planejamento Técnico: Painel Administrativo com Cloudflare Pages e D1

Este arquivo contém todas as especificações técnicas, arquitetura de banco de dados, endpoints de API e lógica de frontend necessários para implementar o rastreamento de métricas e o Painel Administrativo do site **Talyson Indica** no futuro.

---

## 1. Arquitetura Geral

* **Hospedagem:** Cloudflare Pages (com deploy automático via GitHub).
* **Funções de API (Backend):** Cloudflare Pages Functions (arquivos JavaScript dentro da pasta `/functions` que rodam como Workers).
* **Banco de Dados:** Cloudflare D1 (Banco de dados relacional SQL serverless no Edge, baseado em SQLite).
* **Visualização:** Painel administrativo integrado no próprio site em `/admin.html` protegido por senha e com gráficos gerados pelo **Chart.js**.

---

## 2. Estrutura do Banco de Dados (Cloudflare D1 Schema)

Para inicializar o banco de dados, criaremos uma migration SQL (ex: `migrations/0001_create_analytics.sql`) com a seguinte estrutura:

```sql
-- Tabela para registrar visitas e interações dos usuários
CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    event_type TEXT NOT NULL, -- 'pageview', 'click_product', 'click_share', 'click_telegram'
    product_id TEXT,          -- ID do produto (nulo para visualização de página e cliques gerais)
    referrer TEXT,            -- URL de referência (onde o usuário estava antes de entrar)
    utm_source TEXT,          -- Origem da UTM (ex: 'instagram', 'youtube', 'tiktok', 'facebook')
    utm_medium TEXT,          -- Canal da UTM (ex: 'bio', 'status', 'video_description')
    device_type TEXT          -- Tipo de dispositivo ('mobile', 'desktop', 'tablet')
);

-- Índices para otimizar buscas por data e filtros do painel
CREATE INDEX IF NOT EXISTS idx_events_date ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_events_type ON analytics_events(event_type);
```

---

## 3. Endpoints de API (Backend em `/functions`)

O Cloudflare Pages mapeia automaticamente arquivos na pasta `/functions` para rotas de API. Criaremos dois endpoints:

### Rota A: `POST /api/track` (Registrar Evento)
* **Arquivo:** `/functions/api/track.js`
* **Objetivo:** Receber dados de cliques e visitas do frontend e salvar no D1.
* **Payload esperado (JSON):**
  ```json
  {
    "event_type": "click_product",
    "product_id": "ml-12345",
    "referrer": "https://instagram.com",
    "utm_source": "instagram",
    "utm_medium": "bio"
  }
  ```
* **Lógica:** Insere o registro no banco D1 associando a data/hora atual e o `User-Agent` do navegador para deduzir se é celular ou computador.

### Rota B: `GET /api/analytics` (Consultar Métricas para o Painel)
* **Arquivo:** `/functions/api/analytics.js`
* **Objetivo:** Retornar estatísticas agregadas filtradas por período para alimentar os gráficos.
* **Parâmetros de busca (Query Params):**
  * `start_date` (ex: `2026-07-01`)
  * `end_date` (ex: `2026-07-07`)
* **Segurança:** Exigirá um cabeçalho `Authorization: Bearer <SENHA_ADMIN>` configurado como variável de ambiente no Cloudflare (`ADMIN_PASSWORD`).
* **JSON Retornado:**
  ```json
  {
    "summary": { "total_pageviews": 1500, "total_product_clicks": 820, "total_telegram_clicks": 340 },
    "traffic_sources": [
      { "source": "instagram", "count": 920 },
      { "source": "youtube", "count": 310 },
      { "source": "tiktok", "count": 210 },
      { "source": "direto/outros", "count": 60 }
    ],
    "top_products": [
      { "id": "1", "title": "Fone de Ouvido", "clicks": 240 },
      { "id": "2", "title": "Carregador Rápido", "clicks": 180 }
    ],
    "clicks_over_time": [
      { "date": "2026-07-20", "pageviews": 320, "clicks": 180 },
      { "date": "2026-07-21", "pageviews": 350, "clicks": 210 }
    ]
  }
  ```

---

## 4. Integração no Frontend (`app.js`)

Modificaremos o `app.js` existente para capturar as interações silenciosamente:

```javascript
// Lógica para capturar UTMs e referências ao carregar o site
function getAnalyticsMetadata() {
    const urlParams = new URLSearchParams(window.location.search);
    return {
        referrer: document.referrer || 'direto',
        utm_source: urlParams.get('utm_source') || '',
        utm_medium: urlParams.get('utm_medium') || ''
    };
}

// Enviar evento para a API
async function trackEvent(eventType, productId = null) {
    const metadata = getAnalyticsMetadata();
    try {
        await fetch('/api/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                event_type: eventType,
                product_id: productId,
                ...metadata
            })
        });
    } catch (err) {
        console.warn('Erro ao registrar métrica:', err);
    }
}

// Disparadores automáticos no app.js:
// 1. Ao carregar a página:
document.addEventListener('DOMContentLoaded', () => {
    trackEvent('pageview');
});

// 2. No clique do botão "Ver Produto":
// Dentro de renderProducts(), adicionar: onClick="trackEvent('click_product', '${product.id}')"

// 3. No clique do botão "Copiar Link":
// Dentro de copyLink(), adicionar: trackEvent('click_share', productId)

// 4. No clique do botão do Telegram:
// Adicionar listener ao .telegram-btn: trackEvent('click_telegram')
```

---

## 5. Tela Administrativa (`admin.html`)

Uma nova página `admin.html` será criada com a estética premium do site (modo escuro, bordas arredondadas e glows verdes):

* **Segurança de Entrada:** Um formulário simples pedindo a senha administrativa antes de exibir o conteúdo. A senha será salva localmente no `sessionStorage` para evitar pedir a todo momento.
* **Layout:**
  * **Cards de Resumo:** Total de Visitas, Cliques em Produtos, Cliques no Telegram, Taxa de Conversão Média.
  * **Filtros rápidos de Data:** "Hoje", "Ontem", "Últimos 7 dias", "Últimos 30 dias" e "Período Personalizado".
  * **Gráficos (Chart.js):**
    * Gráfico de Rosca/Pizza para Origens (Instagram vs. TikTok vs. Youtube vs. Facebook).
    * Gráfico de Linhas para evolução diária de acessos.
    * Gráfico de Barras Horizontais para ranking de produtos mais clicados.
  * **Lista Detalhada:** Tabela listando os produtos e o total de acessos de cada um.

---

## 6. Passo a Passo para o Deploy no Cloudflare (Como Fazer)

Quando você decidir ativar esse painel, o processo de setup será o seguinte:

1. **Criar o Banco no Cloudflare:**
   No terminal do seu projeto, executaremos o comando para criar o banco de dados D1:
   ```bash
   npx wrangler d1 create talyson-indica-db
   ```
   *Isso gerará o ID do banco de dados (database_id).*

2. **Configurar as Vinculações (Bindings):**
   Criaremos ou atualizaremos o arquivo `wrangler.toml` no projeto contendo:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "talyson-indica-db"
   database_id = "SEU_DATABASE_ID_AQUI"
   ```

3. **Subir e Aplicar as Migrações:**
   Criaremos as tabelas localmente e depois aplicaremos na nuvem usando:
   ```bash
   npx wrangler d1 migrations apply talyson-indica-db --remote
   ```

4. **Vincular no Painel do Cloudflare Pages:**
   * No painel da Cloudflare Web, em **Pages** > **Seu Projeto** > **Settings** > **Functions** > **D1 Database Bindings**, adicionamos uma associação chamada `DB` apontando para o banco `talyson-indica-db`.
   * Em **Environment Variables**, adicionamos a variável `ADMIN_PASSWORD` contendo a senha do seu painel administrativo.

5. **Pronto!** O GitHub Actions ou o deploy automático do Pages compilará as APIs e o painel começará a registrar os dados em tempo real.
