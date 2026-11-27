// Tipos do ponto de entrada do módulo Acertar vistos pelo restante do Gerencial SAE.
// A implementação está em ./AcertarModule.tsx (reexportada por ./index.js).

export interface AcertarModuleProps {
  /** Chamado quando a sessão do sistema expira numa chamada do módulo (passe o `logout` do sistema). */
  onSessionExpired?: () => void;
}

/** Módulo Acertar completo (navegação interna própria). */
export declare function AcertarModule(props: AcertarModuleProps): any;
export default AcertarModule;
