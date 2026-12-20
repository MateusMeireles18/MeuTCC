import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonInput,
  IonButton,
  IonItem,
  IonIcon,
  IonBadge,
  IonButtons,
  IonBackButton,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonModal,
  IonSpinner,
  ToastController,
  AlertController
} from '@ionic/angular/standalone';
import { Cadastro, CadastroService, ItemCadastro, StatusOrcamento, TipoItem } from '../services/cadastro.service';
import { CalculoFreteResponse, EnderecoCep, OpcaoFrete, PecaResultado, PecasService } from '../services/pecas.service';
import { addIcons } from 'ionicons';
import {
  addOutline,
  trashOutline,
  constructOutline,
  cubeOutline,
  checkmarkCircleOutline,
  timeOutline,
  alertCircleOutline,
  personOutline,
  callOutline,
  closeCircleOutline,
  searchOutline,
  locationOutline,
  closeOutline,
  swapHorizontalOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [
    CommonModule,
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonButton,
    IonItem,
    IonIcon,
    IonBadge,
    IonButtons,
    IonBackButton,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonModal,
    IonSpinner
  ],
})
export class HomePage implements OnInit {
  moto: string = '';
  placa: string = '';
  cliente: string = '';
  telefone: string = '';
  status: StatusOrcamento = 'Pendente';

  mostrarPlaca = false;
  mostrarCliente = false;
  mostrarTelefone = false;

  itens: ItemCadastro[] = [
    { nome: '', quantidade: 1, preco: 0, tipo: 'peca' }
  ];

  editId: string | null = null;
  isEditing: boolean = false;
  salvando: boolean = false;

  // Estado do modal de frete (CepCerto) e catálogo de peças
  modalBuscaAberto = false;
  abaModal: 'frete' | 'catalogo' = 'frete';
  indiceItemBusca: number | null = null;

  // Campos da consulta de frete (enviados ao endpoint do CepCerto via pecas-api)
  cepOrigem = '';
  cepDestino = '';
  alturaCm: number | null = 4;
  larguraCm: number | null = 10;
  comprimentoCm: number | null = 10;
  pesoKg: number | null = 0.3;
  valorDeclarado: number | null = 50;
  calculandoFrete = false;
  erroFrete = '';
  resultadoFrete: CalculoFreteResponse | null = null;
  opcaoFreteSelecionada: OpcaoFrete | null = null;

  // Campos do catálogo de peças
  termoBusca = '';
  cepBusca = '';
  buscandoPecas = false;
  erroBusca = '';
  destinoCep: EnderecoCep | null = null;
  resultadosPecas: PecaResultado[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private cadastroService: CadastroService,
    private pecasService: PecasService,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController
  ) {
    addIcons({
      addOutline,
      trashOutline,
      constructOutline,
      cubeOutline,
      checkmarkCircleOutline,
      timeOutline,
      alertCircleOutline,
      personOutline,
      callOutline,
      closeCircleOutline,
      searchOutline,
      locationOutline,
      closeOutline,
      swapHorizontalOutline
    });
  }

  ngOnInit() {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editId = idParam;
      this.isEditing = true;
      this.cadastroService.obter(this.editId).subscribe({
        next: (cadastro) => {
          if (cadastro) {
            this.moto = cadastro.moto || '';
            this.placa = cadastro.placa || '';
            this.cliente = cadastro.cliente || '';
            this.telefone = cadastro.telefone || '';
            this.status = cadastro.status || 'Pendente';

            if (this.placa) this.mostrarPlaca = true;
            if (this.cliente) this.mostrarCliente = true;
            if (this.telefone) this.mostrarTelefone = true;

            this.itens = cadastro.itens?.length
              ? cadastro.itens.map(i => ({ ...i, tipo: i.tipo || 'peca' }))
              : [{ nome: '', quantidade: 1, preco: 0, tipo: 'peca' }];
          }
        },
        error: (err) => console.error('Erro ao obter orçamento da API:', err)
      });
    }
  }

  formatarPlaca() {
    if (this.placa) {
      this.placa = this.placa.toUpperCase().replace(/[^A-Z0-9-]/g, '');
    }
  }

  adicionarCampo(tipo: 'placa' | 'cliente' | 'telefone') {
    if (tipo === 'placa') this.mostrarPlaca = true;
    if (tipo === 'cliente') this.mostrarCliente = true;
    if (tipo === 'telefone') this.mostrarTelefone = true;
  }

  removerCampo(tipo: 'placa' | 'cliente' | 'telefone') {
    if (tipo === 'placa') {
      this.placa = '';
      this.mostrarPlaca = false;
    }
    if (tipo === 'cliente') {
      this.cliente = '';
      this.mostrarCliente = false;
    }
    if (tipo === 'telefone') {
      this.telefone = '';
      this.mostrarTelefone = false;
    }
  }

  adicionarItem(tipo: TipoItem = 'peca') {
    this.itens.push({ nome: '', quantidade: 1, preco: 0, tipo });
  }

  removerItem(index: number) {
    this.itens.splice(index, 1);
    if (this.itens.length === 0) {
      this.adicionarItem();
    }
  }

  mudarTipoItem(item: ItemCadastro, tipo: TipoItem) {
    item.tipo = tipo;
  }

  abrirBuscaPeca(index: number) {
    this.indiceItemBusca = index;
    const item = this.itens[index];

    this.abaModal = 'frete';
    this.cepOrigem = localStorage.getItem('pardal_cep_origem') || '01310-100';
    this.cepDestino = localStorage.getItem('pardal_ultimo_cep') || '';
    this.valorDeclarado = item?.preco && Number(item.preco) > 0 ? Number(item.preco) : 50;
    this.erroFrete = '';
    this.resultadoFrete = null;
    this.opcaoFreteSelecionada = null;

    this.termoBusca = (item?.nome || '').trim();
    this.cepBusca = this.cepDestino;
    this.erroBusca = '';
    this.modalBuscaAberto = true;
  }

  fecharBuscaPeca() {
    this.modalBuscaAberto = false;
    this.indiceItemBusca = null;
  }

  private aplicarMascaraCep(valor: string): string {
    const digitos = (valor || '').replace(/\D/g, '').slice(0, 8);
    return digitos.length > 5 ? `${digitos.slice(0, 5)}-${digitos.slice(5)}` : digitos;
  }

  formatarCepBusca() {
    this.cepBusca = this.aplicarMascaraCep(this.cepBusca);
  }

  formatarCepOrigem() {
    this.cepOrigem = this.aplicarMascaraCep(this.cepOrigem);
  }

  formatarCepDestino() {
    this.cepDestino = this.aplicarMascaraCep(this.cepDestino);
  }

  inverterCeps() {
    const temp = this.cepOrigem;
    this.cepOrigem = this.cepDestino;
    this.cepDestino = temp;
  }

  calcularFreteCepCerto() {
    const origemDigitos = (this.cepOrigem || '').replace(/\D/g, '');
    const destinoDigitos = (this.cepDestino || '').replace(/\D/g, '');

    if (origemDigitos.length !== 8 || destinoDigitos.length !== 8) {
      this.erroFrete = 'Preencha o CEP de Origem e o CEP de Destino com 8 dígitos.';
      return;
    }

    localStorage.setItem('pardal_cep_origem', this.cepOrigem);
    localStorage.setItem('pardal_ultimo_cep', this.cepDestino);

    this.calculandoFrete = true;
    this.erroFrete = '';
    this.resultadoFrete = null;
    this.opcaoFreteSelecionada = null;

    this.pecasService.calcularFrete({
      cepOrigem: origemDigitos,
      cepDestino: destinoDigitos,
      pesoKg: Number(this.pesoKg) || 0.3,
      alturaCm: Number(this.alturaCm) || 4,
      larguraCm: Number(this.larguraCm) || 10,
      comprimentoCm: Number(this.comprimentoCm) || 10,
      valorDeclarado: Number(this.valorDeclarado) || 50
    }).subscribe({
      next: (resp) => {
        this.calculandoFrete = false;
        this.resultadoFrete = resp;
        this.opcaoFreteSelecionada = resp.frete?.opcoes?.[0] || null;
      },
      error: (err) => {
        this.calculandoFrete = false;
        this.erroFrete = err.error?.erro || 'Não foi possível conectar na API de frete (porta 3001).';
      }
    });
  }

  selecionarOpcaoFrete(opcao: OpcaoFrete) {
    this.opcaoFreteSelecionada = opcao;
  }

  aplicarFreteNoItem() {
    if (this.indiceItemBusca === null || !this.opcaoFreteSelecionada) return;
    const item = this.itens[this.indiceItemBusca];
    if (!item) return;

    const precoAtual = Number(item.preco) || 0;
    const valorFrete = Number(this.opcaoFreteSelecionada.valor) || 0;
    item.preco = Math.round((precoAtual + valorFrete) * 100) / 100;

    this.mostrarToast(
      `Frete ${this.opcaoFreteSelecionada.servico} (+ R$ ${valorFrete.toFixed(2)}) somado na peça!`
    );
    this.fecharBuscaPeca();
  }

  pesquisarPecas() {
    const cepDigitos = (this.cepBusca || '').replace(/\D/g, '');
    if (cepDigitos.length > 0 && cepDigitos.length !== 8) {
      this.erroBusca = 'Informe um CEP completo com 8 dígitos (ou deixe vazio).';
      return;
    }

    if (cepDigitos.length === 8) {
      localStorage.setItem('pardal_ultimo_cep', this.cepBusca);
    }

    this.buscandoPecas = true;
    this.erroBusca = '';

    this.pecasService.buscarPecas(this.termoBusca, cepDigitos).subscribe({
      next: (resp) => {
        this.buscandoPecas = false;
        this.destinoCep = resp.destino;
        this.resultadosPecas = resp.resultados || [];
      },
      error: (err) => {
        this.buscandoPecas = false;
        this.erroBusca = err.error?.erro || 'Não foi possível conectar na API de peças. Verifique se ela está rodando na porta 3001.';
      }
    });
  }

  aplicarPecaEncontrada(peca: PecaResultado, incluirFrete: boolean) {
    if (this.indiceItemBusca === null) return;
    const item = this.itens[this.indiceItemBusca];
    if (!item) return;

    item.nome = peca.nome;
    item.preco = incluirFrete ? peca.totalComFrete : peca.preco;

    this.mostrarToast(
      incluirFrete
        ? 'Peça + frete adicionados ao orçamento!'
        : 'Preço da peça adicionado ao orçamento!'
    );
    this.fecharBuscaPeca();
  }

  getQtd(item: ItemCadastro): number {
    if (item.tipo === 'servico') return 1;
    if (item.quantidade === null || item.quantidade === undefined || (item.quantidade as any) === '') {
      return 1;
    }
    const val = Number(item.quantidade);
    return isNaN(val) ? 1 : val;
  }

  getItemTotal(item: ItemCadastro): number {
    const qtd = this.getQtd(item);
    const preco = Number(item.preco) || 0;
    return qtd * preco;
  }

  getTotalPecas(): number {
    return this.itens
      .filter(i => (i.tipo || 'peca') === 'peca')
      .reduce((acc, item) => acc + this.getItemTotal(item), 0);
  }

  getTotalServicos(): number {
    return this.itens
      .filter(i => i.tipo === 'servico')
      .reduce((acc, item) => acc + this.getItemTotal(item), 0);
  }

  getTotalGeral(): number {
    return this.itens.reduce((acc, item) => acc + this.getItemTotal(item), 0);
  }

  async mostrarToast(mensagem: string) {
    const toast = await this.toastCtrl.create({
      message: mensagem,
      duration: 2500,
      color: 'success',
      position: 'bottom'
    });
    await toast.present();
  }

  async mostrarAlerta(titulo: string, mensagem: string) {
    const alert = await this.alertCtrl.create({
      header: titulo,
      message: mensagem,
      buttons: ['OK']
    });
    await alert.present();
  }

  enviar() {
    const moto = this.moto.trim();
    if (!moto) {
      this.mostrarAlerta('Atenção', 'Informe a identificação da moto.');
      return;
    }

    const itensValidos = this.itens.filter(i => (i.nome && i.nome.trim() !== '') || (i.preco && Number(i.preco) > 0));
    const itensParaSalvar = (itensValidos.length > 0 ? itensValidos : this.itens).map(i => ({
      ...i,
      quantidade: this.getQtd(i),
      preco: Number(i.preco) || 0
    }));

    const cadastroFinal: Cadastro = {
      moto,
      placa: this.mostrarPlaca ? this.placa.trim().toUpperCase() : '',
      cliente: this.mostrarCliente ? this.cliente.trim() : '',
      telefone: this.mostrarTelefone ? this.telefone.trim() : '',
      status: this.status,
      itens: itensParaSalvar
    };

    this.salvando = true;

    if (this.isEditing && this.editId) {
      cadastroFinal.id = this.editId;
      this.cadastroService.atualizar(this.editId, cadastroFinal).subscribe({
        next: () => {
          this.salvando = false;
          this.mostrarToast('Orçamento atualizado com sucesso!');
          this.finalizar();
        },
        error: (err) => {
          console.error('Erro ao atualizar orçamento:', err);
          this.salvando = false;
          const detalhe = err.error?.message || err.error?.title || (typeof err.error === 'string' ? err.error : null) || err.message || 'Erro de conexão';
          this.mostrarAlerta(`Erro (${err.status || 'Rede'})`, detalhe);
        }
      });
    } else {
      this.cadastroService.adicionar(cadastroFinal).subscribe({
        next: () => {
          this.salvando = false;
          this.mostrarToast('Orçamento cadastrado com sucesso!');
          this.finalizar();
        },
        error: (err) => {
          console.error('Erro ao cadastrar orçamento:', err);
          this.salvando = false;
          const detalhe = err.error?.message || err.error?.title || (typeof err.error === 'string' ? err.error : null) || err.message || 'Erro de conexão';
          this.mostrarAlerta(`Erro (${err.status || 'Rede'})`, detalhe);
        }
      });
    }
  }

  private finalizar() {
    this.moto = '';
    this.placa = '';
    this.cliente = '';
    this.telefone = '';
    this.status = 'Pendente';
    this.mostrarPlaca = false;
    this.mostrarCliente = false;
    this.mostrarTelefone = false;
    this.itens = [{ nome: '', quantidade: 1, preco: 0, tipo: 'peca' }];
    this.isEditing = false;
    this.editId = null;
    this.router.navigate(['/principal']);
  }
}
