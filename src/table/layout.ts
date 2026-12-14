import type {Board} from '../store';

export type Seat = Board['seats'][number] & {connected?:boolean; portrait?:string};
export type TableBoard = Omit<Board,'seats'> & {
  seats:Seat[];
  drawCount?:number;
  discardCount?:number;
};

export function positionSeats(seats:readonly Seat[], viewer:string) {
  const offset = Math.max(0,seats.findIndex(s=>s.id===viewer));
  return seats.map((seat,index)=>{
    const angle = 2*Math.PI*((index-offset+seats.length)%seats.length)/seats.length;
    return {seat, x:50-43*Math.sin(angle), y:50+41*Math.cos(angle)};
  });
}

// Printed board artwork only. The server chooses all actual executive actions.
export function powerSlots(players:number) {
  return [players>=9?'Investigate':'', players>=7?'Investigate':'',
    players<=6?'Peek':'Appoint','Execute','Execute','Victory'];
}
