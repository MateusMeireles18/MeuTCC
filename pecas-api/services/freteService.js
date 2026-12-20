import { limparCep } from './cepService.js';

const REGIAO_POR_UF = {
  SP: 'Sudeste', RJ: 'Sudeste', MG: 'Sudeste', ES: 'Sudeste',
  PR: 'Sul', SC: 'Sul', RS: 'Sul',
  DF: 'Centro-Oeste', GO: 'Centro-Oeste', MT: 'Centro-Oeste', MS: 'Centro-Oeste',
  BA: 'Nordeste', SE: 'Nordeste', AL: 'Nordeste', PE: 'Nordeste', PB: 'Nordeste',
  RN: 'Nordeste', CE: 'Nordeste', PI: 'Nordeste', MA: 'Nordeste',
  TO: 'Norte', PA: 'Norte', AM: 'Norte', RR: 'Norte', AP: 'Norte', AC: 'Norte', RO: 'Norte'
};

function arredondar(valor) {
  return Math.round(valor * 100) / 100;
}

/**
 * Converte strings brasileiras como "25,80" ou "7 dias" em número.
 */
function parseNumeroBR(valor) {
  if (typeof valor === 'number') return valor;
  const limpo = String(valor || '').replace(/[^\d,.-]/g, '').replace(',', '.');
  const num = Number(limpo);
  return Number.isFinite(num) ? num : 0;
}

/**
 * Marca qual opção é a mais barata e qual é a mais rápida (igual ao CEP Certo).
 */
function marcarDestaques(opcoes) {
  if (!opcoes || opcoes.length === 0) return [];

  let menorValor = Infinity;
  let menorPrazo = Infinity;

  for (const op of opcoes) {
    if (op.valor < menorValor) menorValor = op.valor;
    if (op.prazoDias < menorPrazo) menorPrazo = op.prazoDias;
  }

  let marcouBarato = false;
  let marcouRapido = false;

  return opcoes.map((op) => {
    const maisBarato = !marcouBarato && op.valor === menorValor;
    if (maisBarato) marcouBarato = true;

    const maisRapido = !marcouRapido && op.prazoDias === menorPrazo;
    if (maisRapido) marcouRapido = true;

    return {
      ...op,
      maisBarato,
      maisRapido
    };
  });
}

/**
 * Plano B (fallback): calcula frete estimado por UF/Região quando a chave CEPCERTO_KEY
 * ainda não foi configurada no .env.
 */
function calcularFreteEstimado(pacote, origem, destino, motivoFallback = null) {
  const ufOrigem = origem?.uf || pacote.ufOrigem || 'SP';
  const ufDestino = destino?.uf || 'SP';
  const regiaoOrigem = REGIAO_POR_UF[ufOrigem] || 'Sudeste';
  const regiaoDestino = REGIAO_POR_UF[ufDestino] || 'Sudeste';

  const pesoKg = Math.max(0.1, Number(pacote.pesoKg) || 0.3);
  const alturaCm = Math.max(2, Number(pacote.alturaCm) || 10);
  const larguraCm = Math.max(10, Number(pacote.larguraCm) || 15);
  const comprimentoCm = Math.max(10, Number(pacote.comprimentoCm) || 15);
  const valorDeclarado = Math.max(0, Number(pacote.valorDeclarado ?? pacote.preco) || 50);

  let basePac = 24.9;
  let prazoPac = 6;
  let prazoSedex = 2;

  if (ufOrigem === ufDestino) {
    basePac = 15.9;
    prazoPac = 4;
    prazoSedex = 1;
  } else if (regiaoOrigem === regiaoDestino) {
    basePac = 21.5;
    prazoPac = 5;
    prazoSedex = 1;
  } else if (
    (regiaoOrigem === 'Sudeste' && (regiaoDestino === 'Sul' || regiaoDestino === 'Centro-Oeste')) ||
    (regiaoOrigem === 'Centro-Oeste' && regiaoDestino === 'Sudeste')
  ) {
    basePac = 28.5;
    prazoPac = 6;
    prazoSedex = 2;
  } else if (regiaoDestino === 'Nordeste') {
    basePac = 36.9;
    prazoPac = 8;
    prazoSedex = 4;
  } else if (regiaoDestino === 'Norte') {
    basePac = 46.9;
    prazoPac = 11;
    prazoSedex = 5;
  }

  const pesoCubado = (alturaCm * larguraCm * comprimentoCm) / 6000;
  const pesoCobrado = Math.max(pesoKg, pesoCubado);
  const adicionalPeso = Math.max(0, pesoCobrado - 0.5) * 4.2;
  const seguro = valorDeclarado > 50 ? (valorDeclarado - 50) * 0.01 : 0;

  const valorPac = arredondar(basePac + adicionalPeso + seguro);
  const valorSedex = arredondar(valorPac * 1.48 + 4.5);
  const valorJadlogCom = arredondar(valorPac * 0.91);
  const valorJadlogPac = arredondar(valorPac * 0.95);
  const valorLoggi = arredondar(valorPac * 0.96);

  const lista = [
    { transportadora: 'Correios', servico: 'SEDEX', valor: valorSedex, prazoDias: prazoSedex },
    { transportadora: 'Correios', servico: 'PAC', valor: valorPac, prazoDias: prazoPac },
    { transportadora: 'Jadlog', servico: '.COM', valor: valorJadlogCom, prazoDias: prazoPac + 2 },
    { transportadora: 'Jadlog', servico: 'Package', valor: valorJadlogPac, prazoDias: prazoPac + 3 },
    { transportadora: 'Loggi', servico: 'Express', valor: valorLoggi, prazoDias: prazoPac + 4 }
  ];

  if (pesoKg <= 0.35 && alturaCm <= 4 && larguraCm <= 16 && comprimentoCm <= 24) {
    lista.push({
      transportadora: 'Correios',
      servico: 'PAC MINI',
      valor: arredondar(Math.max(12.9, valorPac * 0.74)),
      prazoDias: prazoPac + 3
    });
  }

  lista.sort((a, b) => a.valor - b.valor);
  const opcoes = marcarDestaques(lista);
  const maisBarata = opcoes[0];

  return {
    freteGratis: false,
    freteCalculado: true,
    valorFrete: maisBarata.valor,
    prazoDias: maisBarata.prazoDias,
    transportadoraPadrao: `${maisBarata.transportadora} ${maisBarata.servico}`,
    modoCalculo: motivoFallback ? 'estimado_fallback' : 'estimado_uf',
    observacao: motivoFallback || 'Cálculo estimado por estado (adicione CEPCERTO_KEY no .env para valores oficiais do CepCerto)',
    opcoes
  };
}

/**
 * Consulta o endpoint oficial de cotação de frete do CepCerto (Token de postagem):
 * POST https://cepcerto.com/api-cotacao-frete/
 */
async function consultarCepCerto(pacote, cepOrigem, cepDestino, token, baseUrl = 'https://cepcerto.com') {
  const origemLimpo = limparCep(cepOrigem);
  const destinoLimpo = limparCep(cepDestino);
  const pesoKg = Math.min(30, Math.max(0.1, Number(pacote.pesoKg) || 0.3));
  const alturaCm = Math.min(100, Math.max(2, Math.round(Number(pacote.alturaCm) || 4)));
  const larguraCm = Math.min(100, Math.max(10, Math.round(Number(pacote.larguraCm) || 10)));
  const comprimentoCm = Math.min(100, Math.max(10, Math.round(Number(pacote.comprimentoCm) || 10)));
  const valorEncomenda = Math.min(35000, Math.max(50, Number(pacote.valorDeclarado ?? pacote.preco) || 50));

  const endpoint = `${baseUrl}/api-cotacao-frete/`;

  const payload = {
    token_cliente_postagem: token,
    cep_remetente: origemLimpo,
    cep_destinatario: destinoLimpo,
    peso: String(pesoKg),
    altura: String(alturaCm),
    largura: String(larguraCm),
    comprimento: String(comprimentoCm),
    valor_encomenda: valorEncomenda.toFixed(2)
  };

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10000)
  });

  if (!resp.ok) {
    throw new Error(`CepCerto retornou status ${resp.status}`);
  }

  const dados = await resp.json();
  if (!dados || dados.erro || dados.error || dados.status === 'erro') {
    throw new Error(dados?.mensagem || dados?.erro || dados?.error || 'Resposta inválida do CepCerto');
  }

  const lista = [];
  const bloco = dados.frete && typeof dados.frete === 'object' ? dados.frete : dados;

  // Caso a API retorne um array direto de cotações
  if (Array.isArray(bloco)) {
    for (const item of bloco) {
      const valor = parseNumeroBR(item.valor || item.preco || item.price);
      if (valor > 0) {
        lista.push({
          transportadora: item.transportadora || item.empresa || 'Transportadora',
          servico: item.servico || item.modalidade || item.nome || 'Frete',
          valor: arredondar(valor),
          prazoDias: parseNumeroBR(item.prazo || item.prazo_dias || item.prazoDias) || 5
        });
      }
    }
  } else {
    // Formato de objeto com chaves por serviço (valor_sedex, valor_pac, valor_jadlog_*, valor_loggi, etc.)
    const mapaServicos = [
      {
        transportadora: 'Correios',
        servico: 'SEDEX',
        valor: parseNumeroBR(bloco.valor_sedex || bloco.valorsedex_desconto_cepcerto || bloco.valorsedex),
        prazo: parseNumeroBR(bloco.prazo_sedex || bloco.prazosedex) || 2
      },
      {
        transportadora: 'Correios',
        servico: 'PAC',
        valor: parseNumeroBR(bloco.valor_pac || bloco.valorpac_desconto_cepcerto || bloco.valorpac),
        prazo: parseNumeroBR(bloco.prazo_pac || bloco.prazopac) || 6
      },
      {
        transportadora: 'Correios',
        servico: 'PAC MINI',
        valor: parseNumeroBR(bloco.valor_pac_mini || bloco.valor_mini_envios || bloco.valorminienvios_cepcerto),
        prazo: parseNumeroBR(bloco.prazo_pac_mini || bloco.prazo_mini_envios || bloco.prazominienvios_cepcerto) || 8
      },
      {
        transportadora: 'Jadlog',
        servico: '.COM',
        valor: parseNumeroBR(bloco.valor_jadlog_comercial || bloco.valor_jadlog_com),
        prazo: parseNumeroBR(bloco.prazo_jadlog_comercial || bloco.prazo_jadlog_com) || 7
      },
      {
        transportadora: 'Jadlog',
        servico: 'Package',
        valor: parseNumeroBR(bloco.valor_jadlog_package || bloco.valor_jadlog_pac),
        prazo: parseNumeroBR(bloco.prazo_jadlog_package || bloco.prazo_jadlog_pac) || 8
      },
      {
        transportadora: 'Loggi',
        servico: 'Express',
        valor: parseNumeroBR(bloco.valor_loggi),
        prazo: parseNumeroBR(bloco.prazo_loggi) || 6
      }
    ];

    for (const item of mapaServicos) {
      if (item.valor > 0) {
        lista.push({
          transportadora: item.transportadora,
          servico: item.servico,
          valor: arredondar(item.valor),
          prazoDias: item.prazo
        });
      }
    }
  }

  if (lista.length === 0) {
    throw new Error('CepCerto não retornou modalidades válidas para este pacote');
  }

  lista.sort((a, b) => a.valor - b.valor);
  const opcoes = marcarDestaques(lista);
  const maisBarata = opcoes[0];

  return {
    freteGratis: false,
    freteCalculado: true,
    valorFrete: maisBarata.valor,
    prazoDias: maisBarata.prazoDias,
    transportadoraPadrao: `${maisBarata.transportadora} ${maisBarata.servico}`,
    modoCalculo: 'cepcerto_api',
    observacao: 'Cotação oficial via API CepCerto',
    opcoes
  };
}

/**
 * Consulta opcional na API Sandbox do Melhor Envio.
 */
async function consultarMelhorEnvioSandbox(pacote, cepOrigem, cepDestino, token, userAgent) {
  const payload = {
    from: { postal_code: limparCep(cepOrigem || '01001000') },
    to: { postal_code: limparCep(cepDestino) },
    products: [
      {
        id: pacote.id || 'item-avulso',
        width: Number(pacote.larguraCm) || 15,
        height: Number(pacote.alturaCm) || 10,
        length: Number(pacote.comprimentoCm) || 15,
        weight: Number(pacote.pesoKg) || 0.5,
        insurance_value: Number(pacote.valorDeclarado ?? pacote.preco) || 50,
        quantity: 1
      }
    ],
    options: { receipt: false, own_hand: false }
  };

  const resp = await fetch('https://sandbox.melhorenvio.com.br/api/v2/me/shipment/calculate', {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'User-Agent': userAgent || 'OficinaPardalTCC (contato@oficinapardal.com)'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000)
  });

  if (!resp.ok) {
    throw new Error(`Melhor Envio retornou status ${resp.status}`);
  }

  const dados = await resp.json();
  if (!Array.isArray(dados)) {
    throw new Error('Resposta inesperada do Melhor Envio');
  }

  const lista = dados
    .filter((item) => !item.error && item.price)
    .map((item) => ({
      transportadora: item.company?.name || 'Transportadora',
      servico: item.name || 'Frete',
      valor: arredondar(Number(item.custom_price || item.price)),
      prazoDias: Number(item.custom_delivery_time || item.delivery_time || 5)
    }))
    .sort((a, b) => a.valor - b.valor);

  if (lista.length === 0) {
    throw new Error('Nenhuma modalidade disponível para este CEP no Sandbox');
  }

  const opcoes = marcarDestaques(lista.slice(0, 6));
  const maisBarata = opcoes[0];

  return {
    freteGratis: false,
    freteCalculado: true,
    valorFrete: maisBarata.valor,
    prazoDias: maisBarata.prazoDias,
    transportadoraPadrao: `${maisBarata.transportadora} ${maisBarata.servico}`,
    modoCalculo: 'melhor_envio_sandbox',
    observacao: 'Cotação oficial via Melhor Envio Sandbox',
    opcoes
  };
}

/**
 * Orquestra o cálculo de frete (prioridade: CepCerto -> Melhor Envio -> Estimado por UF).
 */
export async function calcularFreteAvulso(pacote, origem, destino, config) {
  let erroExterno = null;

  if (config.cepCertoToken) {
    try {
      return await consultarCepCerto(
        pacote,
        origem.cep,
        destino.cep,
        config.cepCertoToken,
        config.cepCertoBaseUrl
      );
    } catch (err) {
      erroExterno = `CepCerto indisponível (${err.message})`;
    }
  }

  if (config.melhorEnvioToken) {
    try {
      return await consultarMelhorEnvioSandbox(
        pacote,
        origem.cep,
        destino.cep,
        config.melhorEnvioToken,
        config.userAgent
      );
    } catch (err) {
      erroExterno = `Melhor Envio indisponível (${err.message})`;
    }
  }

  return calcularFreteEstimado(
    pacote,
    origem,
    destino,
    erroExterno ? `${erroExterno}; usando cálculo estimado por estado` : null
  );
}

/**
 * Orquestra o cálculo de frete para uma peça do catálogo.
 */
export async function calcularFretePeca(peca, destino, config) {
  if (peca.freteGratis) {
    const mesmoEstado = peca.ufOrigem === destino.uf;
    const prazo = mesmoEstado ? 2 : 5;
    return {
      freteGratis: true,
      freteCalculado: true,
      valorFrete: 0,
      prazoDias: prazo,
      transportadoraPadrao: 'Frete Grátis (Fornecedor)',
      modoCalculo: 'frete_gratis',
      observacao: 'Este fornecedor oferece frete grátis para esta peça',
      opcoes: [
        {
          transportadora: peca.fornecedor,
          servico: 'Frete Grátis',
          valor: 0,
          prazoDias: prazo,
          maisBarato: true,
          maisRapido: true
        }
      ]
    };
  }

  const origem = { cep: peca.cepOrigem || '01001000', uf: peca.ufOrigem || 'SP' };
  return calcularFreteAvulso(peca, origem, destino, config);
}
