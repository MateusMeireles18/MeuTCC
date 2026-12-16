/**
 * Limpa caracteres não numéricos de um CEP (ex: "01001-000" -> "01001000").
 */
export function limparCep(cep) {
  return String(cep || '').replace(/\D/g, '');
}

/**
 * Consulta o endereço real de um CEP usando a ViaCEP e, se falhar, tenta a BrasilAPI como reserva.
 */
export async function consultarCep(cepBruto) {
  const cep = limparCep(cepBruto);

  if (cep.length !== 8) {
    throw new Error('CEP inválido. Informe os 8 dígitos (ex.: 01001-000).');
  }

  // 1ª tentativa: ViaCEP
  try {
    const resp = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(5000)
    });

    if (resp.ok) {
      const dados = await resp.json();
      if (dados.erro) {
        throw new Error('CEP não encontrado na base dos Correios.');
      }
      return {
        cep: dados.cep || cep,
        logradouro: dados.logradouro || '',
        bairro: dados.bairro || '',
        cidade: dados.localidade || '',
        uf: dados.uf || '',
        fonte: 'ViaCEP'
      };
    }
  } catch (err) {
    if (err.message.includes('não encontrado')) {
      throw err;
    }
    // Se a ViaCEP estiver lenta ou fora do ar, continua para a BrasilAPI
  }

  // 2ª tentativa: BrasilAPI
  try {
    const resp = await fetch(`https://brasilapi.com.br/api/cep/v2/${cep}`, {
      signal: AbortSignal.timeout(5000)
    });

    if (resp.status === 404) {
      throw new Error('CEP não encontrado.');
    }

    if (resp.ok) {
      const dados = await resp.json();
      return {
        cep: dados.cep || cep,
        logradouro: dados.street || '',
        bairro: dados.neighborhood || '',
        cidade: dados.city || '',
        uf: dados.state || '',
        fonte: 'BrasilAPI'
      };
    }
  } catch (err) {
    if (err.message.includes('não encontrado')) {
      throw err;
    }
  }

  throw new Error('Não foi possível consultar o CEP no momento. Tente novamente.');
}
