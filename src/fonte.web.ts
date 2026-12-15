// Web: Manrope variável (OFL, pacote @fontsource-variable/manrope) aplicada a todo o app.
// O React Native Web fixa a fonte em cada Text, por isso a regra global usa !important.
// Na web, o require de um asset devolve a URL servida pelo Metro ou pelo export.
const manrope: string = require('@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2');

const estilo = document.createElement('style');
estilo.textContent = `
@font-face {
  font-family: 'Manrope';
  font-style: normal;
  font-display: swap;
  font-weight: 200 800;
  src: url(${manrope}) format('woff2-variations');
}
body, body * { font-family: 'Manrope', system-ui, sans-serif !important; }
`;
document.head.appendChild(estilo);

export {};
