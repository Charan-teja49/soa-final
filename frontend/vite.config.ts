import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
 plugins:[react(),tailwindcss()],
 // Preserve the browser-facing Host so proxied API requests remain same-origin
 // at Spring Gateway without broadening its production CORS allowlist.
 server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/api':{target:'http://127.0.0.1:18081',changeOrigin:false}}},
 build:{rollupOptions:{output:{manualChunks(id:string){
  const file=id.replaceAll('\\','/');
  if(!file.includes('/node_modules/'))return;
  if(/\/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(file))return 'react-vendor';
  if(/\/node_modules\/(zod|react-hook-form|@hookform\/resolvers)\//.test(file))return 'form-vendor';
 }}}},
 test:{environment:'jsdom',exclude:['node_modules/**','backend/**','dist/**']}
} as any);
