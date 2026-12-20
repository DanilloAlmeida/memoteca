import { Component, Input, OnInit } from '@angular/core';
import { Pensamento } from './pensamento';
import { PensamentoService } from '../pensamento.service';

@Component({
    selector: 'app-pensamento',
    templateUrl: './pensamento.component.html',
    styleUrls: ['./pensamento.component.css'],
    standalone: false
})
export class PensamentoComponent implements OnInit {

  @Input()
  pensamento: Pensamento = {
    // será que posso comentar?
    id: 0,
    conteudo: 'I love Angular - Sera que esse vai aparecer?',
    autoria: 'Nayane',
    modelo: 'modelo3',
    favorito: false
  };

  @Input() listaFavoritos: Pensamento[] = [];

  constructor(private pensamentoService: PensamentoService) { }

  ngOnInit(): void {
  }

  larguraPensamento(): string {
    if (this.pensamento.conteudo.length >= 256) {
      return 'pensamento-g';
    } else {
      return 'pensamento-p';
    }
  }

  mudarIconeFavorito(): string {
    if (this.pensamento.favorito) {
      return 'ativo';
    } else {
      return 'inativo';
    }
  }

  atualizarFavoritos(): void {
    this.pensamentoService.mudarFavorito(this.pensamento).subscribe(
      () => {
        this.listaFavoritos.splice(this.listaFavoritos.indexOf(this.pensamento), 1);
      }
    );
    console.log(this.pensamento.favorito);
  }
}
