import {faces} from './portrait-data';

// Only the first five portraits are selectable guest IDs.
export const alexPortrait=faces[5];
export function portrait(index:number){
  return faces[index%5];
}
