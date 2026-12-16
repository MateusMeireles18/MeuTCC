import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { consultarCep, limparCep } from './services/cepService.js';
import { calcularFretePeca } from './services/freteService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Carrega o arquivo .env automaticamente (se existir) usando o suporte nativo do Node
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const PORT = Number(process.env.PORT) || 3001;
const CONFIG = {
  melhorEnvioToken: (process.env.MELHOR_ENVIO_TOKEN || '').trim(),
  userAgent: (process.env.MELHOR_ENVIO_USER_AGENT || 'OficinaPardalTCC (contato@oficinapardal.com)').trim()
};

const CATALOGO_PECAS = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'pecas.json'), 'utf8')
);

/**
 * Remove acentos e deixa minúsculo para facilitar a busca (ex: "oleo" acha "Óleo").
 */
function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function enviarJson(res, statusCode, corpo) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(JSON.stringify(corpo));
}

function buscarNoCatalogo(termo) {
  const termoNorm = normalizarTexto(termo);
  if (!termoNorm) {
    return CATALOGO_PECAS;
  }

  const palavras = termoNorm.split(/\s+/).filter(Boolean);

  return CATALOGO_PECAS.filter((peca) => {
    const textoBusca = normalizarTexto(
      `${peca.nome} ${peca.categoria} ${peca.fornecedor} ${peca.palavrasChave}`
    );
    return palavras.every((palavra) => textoBusca.includes(palavra));
  });
}

const server = http.createServer(async (req, res) => {
  // Responde pré-verificação CORS dos navegadores
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const rota = url.pathname;

  try {
    // Rota de verificação de saúde da API
    if (req.method === 'GET' && (rota === '/' || rota === '/health')) {
      enviarJson(res, 200, {
        status: 'online',
        servico: 'Oficina Pardal - API Externa de Peças e Frete',
        melhorEnvioSandboxAtivo: Boolean(CONFIG.melhorEnvioToken),
        totalPecasCatalogo: CATALOGO_PECAS.length
      });
      return;
    }

    // Rota para validar e consultar um CEP isoladamente: GET /api/cep/01001000
    if (req.method === 'GET' && rota.startsWith('/api/cep/')) {
      const cepInformado = rota.replace('/api/cep/', '');
      const endereco = await consultarCep(cepInformado);
      enviarJson(res, 200, endereco);
      return;
    }

    // Rota principal: GET /api/pecas?termo=oleo&cep=01001000
    if (req.method === 'GET' && rota === '/api/pecas') {
      const termo = url.searchParams.get('termo') || '';
      const cepParam = limparCep(url.searchParams.get('cep') || '');

      let destino = null;
      if (cepParam.length > 0) {
        destino = await consultarCep(cepParam);
      }

      const pecasEncontradas = buscarNoCatalogo(termo);

      const resultados = await Promise.all(
        pecasEncontradas.map(async (peca) => {
          if (!destino) {
            return {
              id: peca.id,
              nome: peca.nome,
              categoria: peca.categoria,
              fornecedor: peca.fornecedor,
              cidadeOrigem: peca.cidadeOrigem,
              ufOrigem: peca.ufOrigem,
              preco: peca.preco,
              frete: {
                freteGratis: peca.freteGratis,
                freteCalculado: false,
                valorFrete: 0,
                prazoDias: null,
                transportadoraPadrao: peca.freteGratis ? 'Frete Grátis (Fornecedor)' : 'Informe o CEP para calcular',
                modoCalculo: 'sem_cep',
                opcoes: []
              },
              totalComFrete: peca.preco
            };
          }

          const frete = await calcularFretePeca(peca, destino, CONFIG);
          const totalComFrete = Math.round((peca.preco + frete.valorFrete) * 100) / 100;

          return {
            id: peca.id,
            nome: peca.nome,
            categoria: peca.categoria,
            fornecedor: peca.fornecedor,
            cidadeOrigem: peca.cidadeOrigem,
            ufOrigem: peca.ufOrigem,
            preco: peca.preco,
            frete,
            totalComFrete
          };
        })
      );

      enviarJson(res, 200, {
        termo,
        destino,
        quantidade: resultados.length,
        resultados
      });
      return;
    }

    enviarJson(res, 404, { erro: 'Rota não encontrada.' });
  } catch (err) {
    const status = err.message.includes('CEP') ? 400 : 500;
    enviarJson(res, status, {
      erro: err.message || 'Erro interno ao consultar peças e frete.'
    });
  }
});

server.listen(PORT, () => {
  console.log(`API de Peças e Frete rodando em http://localhost:${PORT}`);
  console.log(
    CONFIG.melhorEnvioToken
      ? 'Modo frete: Melhor Envio Sandbox ativo (com fallback por estado)'
      : 'Modo frete: Estimado por estado via ViaCEP/BrasilAPI (defina MELHOR_ENVIO_TOKEN para ativar o Sandbox)'
  );
});
