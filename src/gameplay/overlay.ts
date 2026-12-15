import {AfterViewInit,Component,ElementRef,output,viewChild} from '@angular/core';

@Component({
  selector:'sh-overlay',
  styleUrl:'./gameplay.scss',
  template:`
    <dialog #panel aria-labelledby="dialog-title" (cancel)="dismiss.emit()">
      <button class="close" autofocus (click)="dismiss.emit()">Close ×</button>
      <ng-content/>
    </dialog>`
})
export class Overlay implements AfterViewInit {
  dismiss=output<void>();
  panel=viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private opener=document.activeElement;
  ngOnDestroy(){
    this.panel().nativeElement.close?.();
    if(this.opener instanceof HTMLElement && this.opener.isConnected)this.opener.focus();
  }
  ngAfterViewInit(){
    const dialog=this.panel().nativeElement;
    if(dialog.showModal)dialog.showModal();
    else dialog.open=true;
  }
}
