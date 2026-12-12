import {defineConfig} from 'vite';
export default defineConfig({build:{rollupOptions:{input:{main:'index.html',testnet:'testnet.html',demo:'demo.html'}}}});
