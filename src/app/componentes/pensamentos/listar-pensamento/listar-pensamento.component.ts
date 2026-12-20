import { Component, OnInit } from '@angular/core';
import { Pensamento } from '../pensamento/pensamento';
import { PensamentoService } from '../pensamento.service';
import { Router } from '@angular/router';

@Component({
    selector: 'app-listar-pensamento',
    templateUrl: './listar-pensamento.component.html',
    styleUrls: ['./listar-pensamento.component.css'],
    standalone: false
})
export class ListarPensamentoComponent implements OnInit {

  listaPensamentos: Pensamento[] = [];
  paginaAtual: number = 1;
  haMaisPensamentos: boolean = true;
  filtro: string = '';
  favoritos: boolean = false;
  listaFavoritos: Pensamento[] = [];
  titulo: string = 'Meu Mural';


  constructor(
    private pensamentoService: PensamentoService,
    private router: Router
  ) { }

  ngOnInit(): void {

    this.pensamentoService.listar(
      this.paginaAtual,
      this.filtro,
      this.favoritos
    ).subscribe((listaPensamentos) => {
        this.listaPensamentos = listaPensamentos;
      });
  }

  carregarMaisPensamentos() {
    this.pensamentoService.listar(
      ++this.paginaAtual,
      this.filtro,
      this.favoritos
    ).subscribe(listaPensamentos => {
      this.listaPensamentos.push(...listaPensamentos);
      if(!listaPensamentos.length ) {
        this.haMaisPensamentos = false;
      }
    })
  }

  pesquisarPensamentos() {
    this.haMaisPensamentos = true;
    this.paginaAtual = 1;
    this.listaPensamentos = [];
    this.pensamentoService.listar(
      this.paginaAtual,
      this.filtro,
      this.favoritos
    ).subscribe(listaPensamentos => {
      this.listaPensamentos = listaPensamentos;
    })
  }

  listarFavoritos() {
    this.titulo = 'Meus Favoritos';
    this.favoritos = true;
    this.haMaisPensamentos = true;
    this.paginaAtual = 1;
    this.pensamentoService.listar(
      this.paginaAtual,
      this.filtro,
      this.favoritos
    ).subscribe(listaPensamentosFavoritos => {
      this.listaPensamentos = listaPensamentosFavoritos
      this.listaFavoritos = listaPensamentosFavoritos;
    })
  }

  listarTodos() {
  //   this.favoritos = false;
  //   this.haMaisPensamentos = true;
  //   this.paginaAtual = 1;
  //   this.pensamentoService.listar(
  //     this.paginaAtual,
  //     this.filtro,
  //     this.favoritos
  //   ).subscribe(listaPensamentos => {
  //     this.listaPensamentos = listaPensamentos;
  //   })
    this.favoritos = false;
    this.paginaAtual = 1;

    this.router.routeReuseStrategy.shouldReuseRoute = () => false;
    this.router.onSameUrlNavigation = 'reload'
    this.router.navigate([this.router.url])
  }
}
