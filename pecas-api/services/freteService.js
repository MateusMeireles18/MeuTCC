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
 * Calcula frete estimado por UF/Região e peso caso o token do Melhor Envio
 * ainda não esteja configurado ou falhe na rede.
 */
function calcularFreteEstimado(peca, destino, motivoFallback = null) {
  const ufOrigem = peca.ufOrigem || 'SP';
  const ufDestino = destino.uf || 'SP';
  const regiaoOrigem = REGIAO_POR_UF[ufOrigem] || 'Sudeste';
  const regiaoDestino = REGIAO_POR_UF[ufDestino] || 'Sudeste';
  const peso = Number(peca.pesoKg) || 0.5;

  let basePac = 24.9;
  let prazoPac = 6;
  let prazoSedex = 3;

  if (ufOrigem === ufDestino) {
    basePac = 14.9;
    prazoPac = 3;
    prazoSedex = 1;
  } else if (regiaoOrigem === regiaoDestino) {
    basePac = 21.5;
    prazoPac = 4;
    prazoSedex = 2;
  } else if (
    (regiaoOrigem === 'Sudeste' && (regiaoDestino === 'Sul' || regiaoDestino === 'Centro-Oeste')) ||
    (regiaoOrigem === 'Centro-Oeste' && regiaoDestino === 'Sudeste')
  ) {
    basePac = 28.9;
    prazoPac = 6;
    prazoSedex = 3;
  } else if (regiaoDestino === 'Nordeste') {
    basePac = 36.9;
    prazoPac = 8;
    prazoSedex = 4;
  } else if (regiaoDestino === 'Norte') {
    basePac = 46.9;
    prazoPac = 11;
    prazoSedex = 5;
  }

  const adicionalPeso = Math.max(0, peso - 1) * 4.5;
  const valorPac = arredondar(basePac + adicionalPeso);
  const valorSedex = arredondar(valorPac * 1.55 + 6);

  const opcoes = [
    {
      transportadora: 'Correios',
      servico: 'PAC (Estimado)',
      valor: valorPac,
      prazoDias: prazoPac
    },
    {
      transportadora: 'Correios',
      servico: 'SEDEX (Estimado)',
      valor: valorSedex,
      prazoDias: prazoSedex
    }
  ];

  return {
    freteGratis: false,
    freteCalculado: true,
    valorFrete: valorPac,
    prazoDias: prazoPac,
    transportadoraPadrao: 'Correios PAC (Estimado)',
    modoCalculo: motivoFallback ? 'estimado_fallback' : 'estimado_uf',
    observacao: motivoFallback || 'Cálculo estimado por estado (CEP validado via ViaCEP/BrasilAPI)',
    opcoes
  };
}

/**
 * Consulta o frete real na API Sandbox do Melhor Envio.
 */
async function consultarMelhorEnvioSandbox(peca, cepDestino, token, userAgent) {
  const payload = {
    from: {
      postal_code: limparCep(peca.cepOrigem || '01001000')
    },
    to: {
      postal_code: limparCep(cepDestino)
    },
    products: [
      {
        id: peca.id,
        width: peca.larguraCm || 15,
        height: peca.alturaCm || 10,
        length: peca.comprimentoCm || 15,
        weight: peca.pesoKg || 0.5,
        insurance_value: peca.preco || 50,
        quantity: 1
      }
    ],
    options: {
      receipt: false,
      own_hand: false
    }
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

  // Filtra apenas modalidades válidas (sem erro e com preço numérico)
  const opcoesValidas = dados
    .filter(item => !item.error && item.price)
    .map(item => ({
      transportadora: item.company?.name || 'Transportadora',
      servico: item.name || 'Frete',
      valor: arredondar(Number(item.custom_price || item.price)),
      prazoDias: Number(item.custom_delivery_time || item.delivery_time || 5)
    }))
    .sort((a, b) => a.valor - b.valor);

  if (opcoesValidas.length === 0) {
    throw new Error('Nenhuma modalidade disponível para este CEP no Sandbox');
  }

  const maisBarata = opcoesValidas[0];

  return {
    freteGratis: false,
    freteCalculado: true,
    valorFrete: maisBarata.valor,
    prazoDias: maisBarata.prazoDias,
    transportadoraPadrao: `${maisBarata.transportadora} ${maisBarata.servico}`,
    modoCalculo: 'melhor_envio_sandbox',
    observacao: 'Cotação oficial via Melhor Envio Sandbox',
    opcoes: opcoesValidas.slice(0, 4)
  };
}

/**
 * Orquestra o cálculo de frete para uma peça:
 * 1) Frete grátis do fornecedor -> R$ 0,00
 * 2) Melhor Envio Sandbox (se MELHOR_ENVIO_TOKEN estiver configurado)
 * 3) Fallback automático por UF/Região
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
          prazoDias: prazo
        }
      ]
    };
  }

  if (config.melhorEnvioToken) {
    try {
      return await consultarMelhorEnvioSandbox(
        peca,
        destino.cep,
        config.melhorEnvioToken,
        config.userAgent
      );
    } catch (err) {
      // Se o token expirar ou o Sandbox oscilar, não quebra a tela: usa o plano B
      return calcularFreteEstimado(
        peca,
        destino,
        `Sandbox indisponível (${err.message}); usando cálculo estimado por estado`
      );
    }
  }

  return calcularFreteEstimado(peca, destino);
}
