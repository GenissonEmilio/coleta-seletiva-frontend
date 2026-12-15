// Web: favicon próprio do Coleta (símbolo de reciclagem do Lucide, licença ISC).
// Sem ele, o navegador reaproveita o ícone em cache de outro app que usou a mesma porta.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="8" fill="#141414"/>
<g transform="translate(4 4)" fill="none" stroke="#5cc08a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
<path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.79 1.79 0 0 1-.004-1.784L7.196 9.5"/>
<path d="M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.78 1.78 0 0 0 0-1.775l-1.226-2.12"/>
<path d="m14 16-3 3 3 3"/><path d="M8.293 13.596 7.196 9.5 3.1 10.598"/>
<path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.78 1.78 0 0 1 1.546.888l3.943 6.843"/>
<path d="m13.378 9.633 4.096 1.098 1.097-4.096"/>
</g></svg>`;

for (const antigo of document.querySelectorAll('link[rel~="icon"]')) antigo.remove();
const link = document.createElement('link');
link.rel = 'icon';
link.type = 'image/svg+xml';
link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
document.head.appendChild(link);

export {};
