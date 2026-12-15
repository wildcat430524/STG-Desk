import {defineConfig} from 'vite';
export default defineConfig({
  base:'./',
  server:{port:5178,strictPort:true},
  build:{
    chunkSizeWarningLimit:900,
    rollupOptions:{output:{manualChunks:{
      editor:['@tiptap/core','@tiptap/starter-kit','@tiptap/markdown','@tiptap/extension-table'],
      math:['katex'],
      syntax:['highlight.js/lib/core'],
    }}},
  },
});
