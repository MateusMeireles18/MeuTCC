# 🏍️ MotoBudget (Oficina Pardal) — Sistema de Gestão de Orçamentos para Oficinas de Motos

<p align="center">
  <img src="https://img.shields.io/badge/.NET_10-512BD4?style=for-the-badge&logo=dotnet&logoColor=white" alt=".NET 10" />
  <img src="https://img.shields.io/badge/C%23-239120?style=for-the-badge&logo=c-sharp&logoColor=white" alt="C#" />
  <img src="https://img.shields.io/badge/Node.js_20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/Ionic_8-3880FF?style=for-the-badge&logo=ionic&logoColor=white" alt="Ionic 8" />
  <img src="https://img.shields.io/badge/Angular_20-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular 20" />
  <img src="https://img.shields.io/badge/Capacitor_8-119EFF?style=for-the-badge&logo=capacitor&logoColor=white" alt="Capacitor 8" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/Clean_Architecture-00599C?style=for-the-badge" alt="Clean Architecture" />
</p>

> 🎓 **Projeto de Conclusão de Curso (TCC)**  
> **Curso:** Técnico em Informática com Ênfase em Programação  
> **Tema:** Aplicativo Móvel Híbrido, Web API em Clean Architecture e Serviço de Cotação de Frete para Gestão de Orçamentos em Oficinas de Motocicletas.

---

## 📌 1. Sobre o Projeto

O **MotoBudget (Oficina Pardal)** é uma solução completa desenvolvida para oficinas mecânicas de pequeno e médio porte gerenciarem orçamentos, peças, mão de obra e ordens de serviço de forma prática e organizada.

Tradicionalmente, orçamentos nesse segmento são anotados em cadernos de papel ou blocos de notas, sujeitos a rasuras, erros manuais de soma e perda de histórico. O projeto resolve isso oferecendo:

- **Cadastro Limpo e Sob Demanda:** Tela inicial enxuta começando apenas com a identificação da moto, com botões dinâmicos para ativar **Placa** (com formatação automática em maiúsculas), **Cliente** e **WhatsApp** apenas quando necessário.
- **Peças vs. Mão de Obra:** Separação clara entre peças (com quantidade e preço unitário, assumindo quantidade `1` automaticamente se o campo ficar vazio) e mão de obra (descrição do serviço + valor), exibindo subtotais separados e total geral em tempo real.
- **Ciclo de Status:** Controle visual por status (`🟡 Pendente`, `🟢 Aprovado`, `✔️ Concluído`).
- **Envio Direto pelo WhatsApp:** Montagem automática de mensagem formatada com moto, placa, itens, valores e status pronta para enviar ao cliente.
- **Comprovante / Ordem de Serviço (O.S.):** Visualização formatada com cabeçalho da oficina, tabela discriminada de peças e serviços, campos de assinatura e termo de garantia legal de 90 dias.
- **Cotação de Frete por CEP e Catálogo de Peças (`pecas-api`):** Serviço externo em Node.js integrado à **API oficial do CepCerto** (com consulta de endereços reais via **ViaCEP** / **BrasilAPI**, suporte opcional ao **Melhor Envio Sandbox** e fallback automático por estado), exibindo selos de **⚡ Mais rápido** e **🏷️ Mais barato** e somando o frete escolhido diretamente no orçamento.
- **Nuvem + Local:** Back-end `.NET 10` containerizado com **Docker**, pronto para deploy no **Render** com **PostgreSQL (Neon)** em produção e **SQLite** automático em ambiente local.

---

## 🏛️ 2. Arquitetura do Sistema

A solução segue o modelo **Cliente-Servidor desacoplado com dois serviços REST**:

```mermaid
flowchart TD
    subgraph Frontend ["Front-end Mobile e Web (Ionic 8 / Angular 20)"]
        UI["Interface Standalone (Principal, Home, Anotações)"]
        CS["CadastroService (HTTP / RxJS)"]
        PS["PecasService (HTTP / RxJS)"]
        CAP["Capacitor 8 (Android APK)"]
        UI --> CS
        UI --> PS
        UI -.-> CAP
    end

    subgraph Backend ["API Principal (.NET 10 - Clean Architecture / Render)"]
        API["Budget.Api (Controllers, CORS e Swagger)"]
        APP["Budget.Application (Services, DTOs e FluentValidation)"]
        DOM["Budget.Domain (Entidades e Regras de Negócio)"]
        INFRA["Budget.Infrastructure (EF Core e Repositório)"]

        API --> APP
        APP --> DOM
        INFRA --> DOM
        API --> INFRA
    end

    subgraph Database ["Persistência"]
        PG[("PostgreSQL (Neon - Produção)")]
        SQL[("SQLite (budget.db - Local)")]
        INFRA --> PG
        INFRA --> SQL
    end

    subgraph PecasAPI ["API Externa de Frete e Peças (Node.js - pecas-api)"]
        NODE["server.js (HTTP Nativo / CORS)"]
        CEP["cepService.js (ViaCEP + BrasilAPI)"]
        FRETE["freteService.js (CepCerto + Melhor Envio + Fallback UF)"]
        NODE --> CEP
        NODE --> FRETE
    end

    CS -- "HTTPS / JSON" --> API
    PS -- "HTTP / JSON" --> NODE
```

---

## 🛠️ 3. Tecnologias e Padrões Utilizados

### Front-end (Mobile & Web)
- **[Ionic Framework 8](https://ionicframework.com/):** Componentes nativos responsivos (cards, modais, segmentos, alertas e toasts).
- **[Angular 20](https://angular.dev/):** Arquitetura moderna com *Standalone Components* e nova sintaxe de fluxo (`@if`, `@for`).
- **[Capacitor 8](https://capacitorjs.com/):** Empacotamento híbrido para Android.
- **[TypeScript](https://www.typescriptlang.org/)** e **[RxJS](https://rxjs.dev/):** Tipagem forte e chamadas HTTP reativas.

### Back-end Principal (`back-end/`)
- **[.NET 10 / ASP.NET Core Web API](https://dotnet.microsoft.com/):** API RESTful compilada e escalável.
- **Clean Architecture:** Separação estrita entre `Budget.Domain`, `Budget.Application`, `Budget.Infrastructure` e `Budget.Api`.
- **Entity Framework Core:** Suporte híbrido automático — usa **PostgreSQL (`Npgsql`)** quando `DATABASE_URL` está configurada (Neon/Render) e **SQLite** em desenvolvimento local.
- **FluentValidation & Swagger (OpenAPI):** Validação declarativa de payloads e documentação interativa.
- **Docker:** `Dockerfile` multi-stage para deploy contínuo no **Render**.

### API Externa de Peças e Frete (`pecas-api/`)
- **Node.js 20+ (Zero Dependências Externas):** Servidor HTTP nativo em ES Modules (`node:http`, `fetch` nativo e `process.loadEnvFile`).
- **CepCerto API (`POST /api-cotacao-frete/`):** Cotação real de frete por CEP, peso, dimensões e valor declarado usando `CEPCERTO_POSTAGE_TOKEN`.
- **ViaCEP & BrasilAPI:** Validação e preenchimento real de endereços de origem e destino (logradouro, bairro, cidade e UF) com redundância automática.
- **Melhor Envio Sandbox (Opcional) + Fallback por UF:** Garantia de disponibilidade contínua mesmo sem token configurado ou em caso de instabilidade externa.

---

## 📂 4. Estrutura do Repositório

```text
meuApp/
├── back-end/
│   ├── Dockerfile                   # Build multi-stage para deploy no Render
│   └── src/
│       ├── Budget.Domain/           # Entidade Budget, DomainException e IBudgetRepository
│       ├── Budget.Application/      # DTOs, BudgetService e FluentValidation
│       ├── Budget.Infrastructure/   # BudgetsDbContext (PostgreSQL/SQLite) e BudgetRepository
│       └── Budget.Api/              # BudgetController, Program.cs e Swagger
│
├── pecas-api/                       # API externa em Node.js para frete e catálogo de peças
│   ├── server.js                    # Rotas HTTP (/health, /api/cep/:cep, /api/frete/calcular, /api/pecas)
│   ├── services/
│   │   ├── cepService.js            # Consulta de CEP real (ViaCEP + BrasilAPI)
│   │   └── freteService.js          # Integração CepCerto, Melhor Envio Sandbox e fallback UF
│   ├── data/
│   │   └── pecas.json               # Catálogo inicial de peças de motocicleta
│   ├── .env.example                 # Modelo de variáveis de ambiente (token CepCerto)
│   └── README.md                    # Documentação específica da API de frete
│
├── src/
│   ├── app/
│   │   ├── principal/               # Listagem de orçamentos, WhatsApp e Modal de O.S.
│   │   ├── home/                    # Formulário dinâmico de orçamento + Modal de Frete/Peças
│   │   ├── anotacoes/               # Bloco de anotações rápidas
│   │   └── services/
│   │       ├── cadastro.service.ts  # Integração com Budget.Api e serialização de metadados
│   │       └── pecas.service.ts     # Integração com a pecas-api (frete e catálogo)
│   ├── environments/                # URLs das APIs (local e produção)
│   ├── global.scss                  # Estilos globais, impressão de O.S. e modal de frete
│   └── theme/                       # Paleta de cores e variáveis SCSS (claro/escuro)
│
├── android/                         # Projeto Android gerado pelo Capacitor
├── capacitor.config.ts
├── angular.json
└── package.json
```

---

## 🌐 5. Endpoints das APIs

### A) API Principal de Orçamentos (`back-end`)
- **Produção (Render):** `https://meutcc.onrender.com/api/Budget`
- **Local:** `http://localhost:5042/api/Budget`

| Método | Rota | Descrição | Status Sucesso |
| :---: | :--- | :--- | :---: |
| `GET` | `/api/Budget` | Lista todos os orçamentos cadastrados | `200 OK` |
| `GET` | `/api/Budget/{id}` | Busca os detalhes de um orçamento pelo ID (GUID) | `200 OK` |
| `POST` | `/api/Budget` | Cria um novo orçamento | `201 Created` |
| `PUT` | `/api/Budget/{id}` | Atualiza dados e itens de um orçamento | `204 NoContent` |
| `DELETE`| `/api/Budget/{id}` | Exclui permanentemente um orçamento | `204 NoContent` |

### B) API Externa de Frete e Peças (`pecas-api`)
- **Local:** `http://localhost:3001`

| Método | Rota | Descrição |
| :---: | :--- | :--- |
| `GET` | `/health` | Verifica status da API e integrações ativas (`cepCertoAtivo`, etc.) |
| `GET` | `/api/cep/{cep}` | Valida e retorna logradouro, bairro, cidade e UF via ViaCEP/BrasilAPI |
| `GET` | `/api/frete/calcular` | Calcula frete real por CEP Origem, CEP Destino, peso, dimensões e seguro (CepCerto) |
| `GET` | `/api/pecas?termo=...&cep=...` | Pesquisa peças no catálogo com cálculo de frete por CEP |

---

## 🚀 6. Como Executar o Projeto Localmente

### Pré-requisitos
- [.NET SDK 10+](https://dotnet.microsoft.com/download)
- [Node.js 20+](https://nodejs.org/) e `npm`
- [Ionic CLI](https://ionicframework.com/docs/cli): `npm install -g @ionic/cli`

### 1. Subir o Back-end Principal (.NET — porta `5042`)
```bash
cd back-end/src/Budget.Api
dotnet run
```
> Swagger disponível em: `http://localhost:5042/swagger`

### 2. Subir a API de Frete e Peças (Node.js — porta `3001`)
1. *(Opcional, para cotação real do CepCerto)* Copie `pecas-api/.env.example` para `pecas-api/.env` e informe seu token:
   ```env
   PORT=3001
   CEPCERTO_POSTAGE_TOKEN=seu_token_de_postagem
   ```
2. Em um segundo terminal:
   ```bash
   cd pecas-api
   npm start
   ```
> Status disponível em: `http://localhost:3001/health`

### 3. Subir o Front-end (Ionic / Angular — porta `8100`)
Em um terceiro terminal, na raiz do projeto:
```bash
npm install
ionic serve
```
> Aplicativo disponível em: `http://localhost:8100`

### 4. Compilar e sincronizar para Android (Opcional)
```bash
npm run build
npx cap copy android
npx cap open android
```

---

## 🌟 7. Diferenciais Técnicos do TCC

- **Clean Architecture no .NET 10:** Domínio isolado de frameworks e banco de dados, com entidade rica (`Budget.Create` / `Budget.Update`) e validação com FluentValidation.
- **Persistência Híbrida (Nuvem e Local):** Alternância automática entre **PostgreSQL no Neon** (via `DATABASE_URL` no Render) e **SQLite** local sem alterar o código-fonte.
- **Integração entre Múltiplas APIs Externas:** Consumo seguro de **CepCerto**, **ViaCEP**, **BrasilAPI** e suporte ao **Melhor Envio Sandbox** através de uma API intermediária (`pecas-api`) que protege credenciais via `.env` e possui fallback automático.
- **Fluxo Real de Oficina:** Campos sob demanda, cálculo inteligente de peças e mão de obra, integração com WhatsApp e emissão de Ordem de Serviço.
- **Boas Práticas de Versionamento:** Fluxo com proteção de branch (`main`), desenvolvimento em *feature branches* e revisão via Pull Requests.

---

## 👨‍🎓 Autor
Desenvolvido por **Mateus Meireles** como projeto de **Trabalho de Conclusão de Curso (TCC)** no **Curso Técnico em Informática com Ênfase em Programação**.
