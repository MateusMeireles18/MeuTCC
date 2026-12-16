# API Externa de Peças e Frete — Oficina Pardal

API REST separada em Node.js para buscar peças de motocicleta em distribuidoras e calcular o frete real para o CEP informado pelo usuário.

## Como funciona o frete
1. **CEP real:** consulta a **ViaCEP** (com **BrasilAPI** como reserva) para validar o CEP e descobrir cidade e estado (`UF`).
2. **Frete Grátis:** se a peça/fornecedor tiver `freteGratis: true`, o frete já retorna **R$ 0,00**.
3. **Melhor Envio Sandbox:** se `MELHOR_ENVIO_TOKEN` estiver preenchido, consulta `https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate`.
4. **Plano B (Fallback automático):** se o token ainda não estiver configurado ou o Sandbox estiver fora do ar, calcula um frete estimado realista usando a UF real retornada pelo ViaCEP.

## Rodando localmente
```bash
cd pecas-api
npm start
```
A API sobe por padrão em `http://localhost:3001`.

## Como ativar o Melhor Envio Sandbox (opcional)
1. Crie uma conta gratuita em https://sandbox.melhorenvio.com.br
2. Vá em **Integrações > Área Dev** e gere um Token com permissão `shipping-calculate`.
3. Copie `.env.example` para `.env` dentro de `pecas-api/` e cole seu token em `MELHOR_ENVIO_TOKEN=...`.

## Endpoints disponíveis
- `GET /health` — status da API
- `GET /api/cep/01001000` — consulta endereço pelo CEP
- `GET /api/pecas?termo=oleo&cep=01001000` — busca peças e calcula frete + total
