import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface OpcaoFrete {
  transportadora: string;
  servico: string;
  valor: number;
  prazoDias: number;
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
}
