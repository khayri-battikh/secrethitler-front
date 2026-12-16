import {Component,inject,signal,computed,OnDestroy} from '@angular/core';
import {Store} from '../store';
import {Avatar,gallery,randomPortrait,validName} from './avatar';

@Component({
 selector:'sh-entry',imports:[Avatar],styleUrl:'./lobby.scss',
 template:`
 <div class="welcome">
 <div class="poster">Secret <span>Hitler</span><i>A game of trust and betrayal</i></div>
 <form class="paper entry" (submit)="$event.preventDefault();submit()">
   <div class="identity">
     <small>◆ &nbsp; Guest pass &nbsp; ◆</small>
     <h1>Take your seat</h1>
     <div class="carousel">
     <button type="button" aria-label="Previous portrait" (click)="step(-1)">◀</button>
     <div class="medallion">
       @if(photo()){<img [src]="photo()" alt="Your chosen photo">}
       @else{<sh-avatar [name]="name()" [avatar]="choice()"/>}
     </div>
     <button type="button" aria-label="Next portrait" (click)="step(1)">▶</button>
     </div>
   </div>
   <div class="fields">
    <details>
    <summary>Change portrait</summary>
    <div class="row"><strong>Portrait</strong><button class="link" type="button" (click)="pick(random(choice()))">Shuffle</button></div>
    <div class="gallery">
     @for(p of options;track p.id){
       <button type="button" [attr.aria-label]="'Choose '+p.name" [attr.aria-pressed]="!photo()&&choice()===p.id"
         (click)="pick(p.id)"><sh-avatar [avatar]="p.id" [name]="p.name"/></button>
     }
    </div>
    <input hidden #file type="file" accept="image/png,image/jpeg" (change)="upload(file.files?.[0]);file.value=''">
    <button class="link" type="button" (click)="file.click()">+ Upload a photo</button>
    <p>Shared with room members. PNG or JPEG · up to 1 MiB · 32–2048 px per side</p>
    </details>
    <label>Nickname<input #nick autocomplete="nickname" placeholder="Your name at the table"
      required maxlength="128" [attr.aria-invalid]="!!name()&&!valid()" aria-describedby="hint"
      (input)="name.set(nick.value)"></label>
    <p id="hint" [hidden]="!name()||valid()" class="problem">Use 1–24 characters with a letter or digit. Spaces, hyphens, underscores and apostrophes are welcome.</p>
    @if(issue()){<p role="alert" class="problem">{{issue()}}</p>}
    <button class="solid" [disabled]="!valid() || checking()">Continue</button>
    <small>5–10 players</small>
   </div>
 </form></div>`
})
export class Entry implements OnDestroy {
  private store=inject(Store);
  name=signal('');
  valid=computed(()=>validName(this.name()));
  options=gallery;
  choice=signal('0');
  step(delta:number){
    this.pick(String((Number(this.choice())+delta+this.options.length)%this.options.length));
  }
  random=randomPortrait;
  photo=signal('');
  issue=signal('');
  checking=signal(false);
  private file?:File;
  private generation=0;
  pick(id:string){
    this.generation++;
    if(this.photo()) URL.revokeObjectURL(this.photo());
    this.photo.set('');this.file=undefined;this.choice.set(id);
    this.issue.set('');this.checking.set(false);
  }
  async upload(file?:File){
    if(!file)return;
    this.pick(this.choice());
    const generation=this.generation;
    this.checking.set(true);
    try{
      if(!['image/png','image/jpeg'].includes(file.type)||file.size>1048576)throw Error();
      const image=await createImageBitmap(file);
      const {width,height}=image;
      image.close();
      if(generation!==this.generation)return;
      if(Math.min(width,height)<32||Math.max(width,height)>2048)throw Error();
      this.file=file;this.photo.set(URL.createObjectURL(file));
    }catch{
      if(generation===this.generation)this.issue.set('Choose a valid PNG or JPEG within the limits above.');
    }finally{if(generation===this.generation)this.checking.set(false)}
  }
  submit(){if(this.valid()&&!this.checking())void this.store.login(this.name(),this.choice(),this.file)}
  ngOnDestroy(){this.pick('0')}
}
