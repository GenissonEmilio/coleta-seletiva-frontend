// Identidade visual baseada na referência "Waste Solutions" escolhida pela equipe:
// navegação escura, área de conteúdo clara, cartões menta com borda verde e botões verdes.
// Os tons de verde foram escurecidos onde o texto branco ficava abaixo de 4,5:1.
export const colors = {
  background: '#f7f9fa',
  surface: '#ffffff',
  text: '#16191c',
  muted: '#5f6b76',
  primary: '#2b8452',
  forest: '#1f6b43',
  deep: '#22392d',
  primarySoft: '#eef8f1',
  accent: '#a6dcb8',
  border: '#e5e9ec',
  danger: '#c53030',
  dangerSoft: '#fdeeee',
  success: '#2b8452',
  info: '#2b5f7a',
  infoSoft: '#e8f1f6',
  warning: '#8a5300',
  warningSoft: '#fff3df',
  nav: '#141414',
  navActive: '#2a2a2a',
  navText: '#f2f2f2',
  navMuted: '#b3b3b3',
  navAccent: '#5cc08a',
  // Areia: off-white da paleta original da equipe, para seções claras que não sejam verdes.
  sand: '#f3f1e7',
  sandLine: '#e2ddca',
} as const;

export const radius = { card: 16, control: 8, pill: 999 } as const;

/** Sombra discreta dos cartões (boxShadow funciona na web e no React Native 0.76+). */
export const shadow = { boxShadow: '0 2px 10px rgba(16, 24, 32, 0.06)' } as const;
