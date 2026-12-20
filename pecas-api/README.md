# API Externa de Frete e Peças — Oficina Pardal (`pecas-api`)

API REST separada em **Node.js (sem dependências externas)** para consulta de endereços por CEP, cotação real de frete e busca em catálogo de peças de motocicleta.

## Como funciona o cálculo de frete
1. **Endereços reais (Origem e Destino):** consulta a **ViaCEP** com **BrasilAPI** como reserva automática para validar os CEPs e retornar logradouro, bairro, cidade e UF.
2. **API Oficial do CepCerto (`CEPCERTO_POSTAGE_TOKEN`):** envia os dados da encomenda (CEPs, peso em kg, altura, largura, comprimento e valor declarado) via `POST /api-cotacao-frete/` para obter cotações reais (Correios, Jadlog e Loggi).
3. **Melhor Envio Sandbox (Opcional):** suporta `MELHOR_ENVIO_TOKEN` como alternativa de cotação.
4. **Plano B (Fallback automático):** se nenhum token estiver configurado ou se a API externa oscilar, calcula valores estimados usando os estados reais retornados pela ViaCEP/BrasilAPI, garantindo que o app nunca pare de funcionar.
5. **Destaques automáticos:** identifica automaticamente a opção **🏷️ Mais barato** (menor valor) e **⚡ Mais rápido** (menor prazo em dias).

## Configuração e execução local

1. *(Opcional, para usar valores reais do CepCerto)* Copie `.env.example` para `.env` dentro de `pecas-api/` e informe seu Token de postagem:
   ```env
   PORT=3001
   CEPCERTO_POSTAGE_TOKEN=seu_token_de_postagem_aqui
   ```
   *(O arquivo `.env` está listado no `.gitignore` e não é enviado ao GitHub.)*

2. Inicie o servidor:
   ```bash
   cd pecas-api
   npm start
   ```
   A API sobe por padrão em `http://localhost:3001`.

## Endpoints disponíveis
- `GET /health` — status da API e indicação se o CepCerto/Melhor Envio estão ativos.
- `GET /api/cep/:cep` — valida e retorna o endereço do CEP (ex.: `/api/cep/01310100`).
- `GET /api/frete/calcular` — calcula o frete entre `cepOrigem` e `cepDestino` informando `pesoKg`, `alturaCm`, `larguraCm`, `comprimentoCm` e `valorDeclarado`.
- `GET /api/pecas?termo=oleo&cep=01001000` — busca peças no catálogo (`data/pecas.json`) e calcula o frete por CEP.
