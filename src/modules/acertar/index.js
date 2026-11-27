// Ponto de entrada do módulo Acertar para o restante do sistema (App.tsx o carrega sob demanda).
// É .js + index.d.ts de propósito: assim a checagem de tipos do Gerencial SAE enxerga só a declaração
// abaixo, e os fontes do módulo são checados à parte, com os tipos do React (ver ./tsconfig.json).
export { AcertarModule, default } from './AcertarModule';
