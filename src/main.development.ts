import {bootstrapApplication} from '@angular/platform-browser';

if (location.hash === '#table') {
  import('./preview/table-preview').then(({TablePreview}) => bootstrapApplication(TablePreview));
} else {
  import('./main');
}
