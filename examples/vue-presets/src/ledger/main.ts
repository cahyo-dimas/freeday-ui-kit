import { createApp } from 'vue';
import '@cahyo-dimas/freeday/css';
import './fonts.css';
import './identity.css';
import './screen.css';
import '@cahyo-dimas/freeday';
import { followDensity } from './layout';
import Ledger from './Ledger.vue';

followDensity();
createApp(Ledger).mount('#app');
