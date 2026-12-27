import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export type TipoItem = 'peca' | 'servico';
export type StatusOrcamento = 'Pendente' | 'Aprovado' | 'Concluido';

export interface ItemCadastro {
  id?: string;
  nome: string;
  quantidade: number;
  preco: number;
  tipo?: TipoItem;
}

export interface Cadastro {
  id?: string;
  moto: string;
  placa?: string;
  cliente?: string;
  telefone?: string;
  status?: StatusOrcamento;
  itens: ItemCadastro[];
}

export interface BudgetItemApiDto {
  id?: string;
  name: string;
  quantity: number;
  unitPrice: number;
  type: TipoItem;
  subtotal?: number;
}

export interface BudgetApiDto {
  id?: string;
  title: string;
  description?: string;
  plate?: string;
  customerName?: string;
  customerPhone?: string;
  status?: StatusOrcamento;
  amount: number;
  createdAt?: string;
  updatedAt?: string;
  items?: BudgetItemApiDto[];
}

@Injectable({ providedIn: 'root' })
export class CadastroService {
  private get apiUrl(): string {
    return environment.apiUrl;
  }

  constructor(private http: HttpClient) {}

  listar(): Observable<Cadastro[]> {
    return this.http.get<BudgetApiDto[]>(this.apiUrl).pipe(
      map(dtos => dtos.map(dto => this.toCadastro(dto)))
    );
  }

  obter(id: string): Observable<Cadastro> {
    return this.http.get<BudgetApiDto>(`${this.apiUrl}/${id}`).pipe(
      map(dto => this.toCadastro(dto))
    );
  }

  adicionar(cadastro: Cadastro): Observable<Cadastro> {
    const payload = this.toApiDto(cadastro);
    return this.http.post<BudgetApiDto>(this.apiUrl, payload).pipe(
      map(dto => this.toCadastro(dto))
    );
  }

  atualizar(id: string, cadastro: Cadastro): Observable<void> {
    cadastro.id = id;
    const payload = this.toApiDto(cadastro);
    return this.http.put<void>(`${this.apiUrl}/${id}`, payload);
  }

  remover(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  private toCadastro(dto: BudgetApiDto): Cadastro {
    let placa = dto.plate || '';
    let cliente = dto.customerName || '';
    let telefone = dto.customerPhone || '';
    let status: StatusOrcamento = (dto.status as StatusOrcamento) || 'Pendente';
    let itens: ItemCadastro[] = [];

    // Modelo normalizado (tabela BudgetItems)
    if (Array.isArray(dto.items) && dto.items.length > 0) {
      itens = dto.items.map(i => ({
        id: i.id,
        nome: i.name || '',
        quantidade: i.quantity ?? 1,
        preco: Number(i.unitPrice) || 0,
        tipo: i.type === 'servico' ? 'servico' : 'peca'
      }));
    } else if (dto.description) {
      // Compatibilidade retroativa para registros antigos salvos antes da normalização
      try {
        const parsed = JSON.parse(dto.description);
        if (Array.isArray(parsed)) {
          itens = parsed;
        } else if (typeof parsed === 'object' && parsed !== null) {
          placa = placa || parsed.placa || '';
          cliente = cliente || parsed.cliente || '';
          telefone = telefone || parsed.telefone || '';
          status = parsed.status || status;
          itens = Array.isArray(parsed.itens) ? parsed.itens : [];
        }
      } catch {
        itens = [{ nome: dto.description, quantidade: 1, preco: dto.amount, tipo: 'peca' }];
      }
    }

    if (itens.length === 0) {
      itens = [{ nome: dto.title, quantidade: 1, preco: dto.amount, tipo: 'peca' }];
    }

    itens = itens.map(i => ({
      id: i.id,
      nome: i.nome || '',
      quantidade: i.quantidade ?? 1,
      preco: Number(i.preco) || 0,
      tipo: i.tipo === 'servico' ? 'servico' : 'peca'
    }));

    return {
      id: dto.id,
      moto: dto.title,
      placa,
      cliente,
      telefone,
      status,
      itens
    };
  }

  private toApiDto(cadastro: Cadastro): BudgetApiDto {
    const items: BudgetItemApiDto[] = (cadastro.itens || []).map(item => ({
      name: item.nome?.trim() || '',
      quantity: item.tipo === 'servico' ? 1 : (Number(item.quantidade) || 1),
      unitPrice: Number(item.preco) || 0,
      type: item.tipo === 'servico' ? 'servico' : 'peca'
    }));

    const totalAmount = items.reduce((acc, item) => acc + (item.quantity * item.unitPrice), 0);

    return {
      id: cadastro.id,
      title: cadastro.moto?.trim() || 'Sem Moto',
      description: '',
      plate: cadastro.placa?.trim().toUpperCase() || '',
      customerName: cadastro.cliente?.trim() || '',
      customerPhone: cadastro.telefone?.trim() || '',
      status: cadastro.status || 'Pendente',
      amount: totalAmount,
      items
    };
  }
}
