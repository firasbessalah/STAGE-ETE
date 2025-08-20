import { Component, OnInit } from '@angular/core';

@Component({
  selector: 'app-features2',
  templateUrl: './features2.component.html',
  styleUrls: ['./features2.component.scss']
})
/**
 * Layout-2 features component
 */
export class Features2Component implements OnInit {

  constructor() { }

  title: string = "Best  Education";
  content: string = "Best  Education for you.";

  ngOnInit(): void {
  }

}
