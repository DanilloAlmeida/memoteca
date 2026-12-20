import { Component, Input, OnInit } from '@angular/core';

@Component({
    selector: 'app-botao-carregar-mais',
    templateUrl: './botao-carregar-mais.component.html',
    styleUrls: ['./botao-carregar-mais.component.css'],
    standalone: false
})
export class BotaoCarregarMaisComponent implements OnInit {

  @Input() haMaisPensamentos: boolean = true;

  constructor() { }

  ngOnInit(): void {
  }

}
