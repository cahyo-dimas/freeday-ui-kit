/* An app with `strict: true` imports the Vue entry. index.d.ts re-exports every SFC, so vue-tsc
   checks each wrapper's template under the app's settings; `skipLibCheck` skips .d.ts files only. */
import * as Freeday from '@cahyo-dimas/freeday/vue';

export const kit: typeof Freeday = Freeday;
