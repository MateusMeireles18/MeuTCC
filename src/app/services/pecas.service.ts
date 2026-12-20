import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface OpcaoFrete {
  transportadora: string;
  servico: string;
  valor: number;
  prazoDias: number;
  maisBarato?: boolean;
  maisRapido?: boolean;
}

export interface FretePeca {
  freteGratis: boolean;
  freteCalculado: boolean;
  valorFrete: number;
  prazoDias: number | null;
  transportadoraPadrao: string;
  modoCalculo: string;
  observacao?: string;
  opcoes: OpcaoFrete[];
}

export interface PecaResultado {
  id: string;
  nome: string;
  categoria: string;
  fornecedor: string;
  cidadeOrigem: string;
  ufOrigem: string;
  preco: number;
  frete: FretePeca;
  totalComFrete: number;
}

export interface EnderecoCep {
  cep: string;
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
  fonte: string;
}

export interface BuscaPecasResponse {
  termo: string;
  destino: EnderecoCep | null;
  quantidade: number;
  resultados: PecaResultado[];
}

export interface CalculoFreteRequest {
  cepOrigem: string;
  cepDestino: string;
  pesoKg: number;
  alturaCm: number;
  larguraCm: number;
  comprimentoCm: number;
  valorDeclarado: number;
}

export interface CalculoFreteResponse {
  origem: EnderecoCep;
  destino: EnderecoCep;
  pacote: {
    pesoKg: number;
    alturaCm: number;
    larguraCm: number;
    comprimentoCm: number;
    valorDeclarado: number;
  };
  frete: FretePeca;
}

@Injectable({ providedIn: 'root' })
export class PecasService {
  private get apiUrl(): string {
    return environment.pecasApiUrl;
  }

  constructor(private http: HttpClient) {}

  buscarPecas(termo: string, cep?: string): Observable<BuscaPecasResponse> {
    let params = new HttpParams();
    if (termo && termo.trim()) {
      params = params.set('termo', termo.trim());
    }
    const cepLimpo = (cep || '').replace(/\D/g, '');
    if (cepLimpo) {
      params = params.set('cep', cepLimpo);
    }

    return this.http.get<BuscaPecasResponse>(`${this.apiUrl}/pecas`, { params });
  }

  calcularFrete(dados: CalculoFreteRequest): Observable<CalculoFreteResponse> {
    const params = new HttpParams()
      .set('cepOrigem', (dados.cepOrigem || '').replace(/\D/g, ''))
      .set('cepDestino', (dados.cepDestino || '').replace(/\D/g, ''))
      .set('pesoKg', String(dados.pesoKg || 0.3))
      .set('alturaCm', String(dados.alturaCm || 4))
      .set('larguraCm', String(dados.larguraCm || 10))
      .set('comprimentoCm', String(dados.comprimentoCm || 10))
      .set('valorDeclarado', String(dados.valorDeclarado || 50));

    return this.http.get<CalculoFreteResponse>(`${this.apiUrl}/frete/calcular`, { params });
  }
}
