// Liga o usuário autenticado do Gerencial SAE (sessão por cookie, tabela au_users) ao cadastro
// de usuários do Acertar (<schema>.usuario), usado para registrar quem enviou cada anexo.
// O login do Acertar é o e-mail do usuário; a senha nunca é usada (a autenticação é a do sistema).
import type { Request } from "express";
import { T, pool } from "./db.js";

/** Usuário colocado em `req.authUser` pelo middleware de sessão do servidor principal. */
export interface AuthUser {
  id: string | number;
  name?: string | null;
  email?: string | null;
  role_id?: string | null;
}

// marcador que nunca confere com um hash de senha: este usuário só entra pela sessão do Gerencial SAE
const SENHA_SSO = "!sso:gerencial-sae";

const cache = new Map<string, number>();

export function authUserDe(req: Request): AuthUser | null {
  return ((req as any).authUser as AuthUser | undefined) ?? null;
}

/** Perfil do Acertar equivalente ao papel do usuário no Gerencial SAE. */
export function perfilDe(user: AuthUser | null): "ADMIN" | "AUDITOR" {
  return user?.role_id === "admin" ? "ADMIN" : "AUDITOR";
}

export function loginDe(user: AuthUser | null): string | null {
  const login = String(user?.email || "").trim().toLowerCase();
  return login || null;
}

/**
 * Id do usuário no cadastro do Acertar (criado na primeira vez). Devolve null se não houver
 * usuário identificável ou se o cadastro falhar — o registro de quem enviou é opcional.
 */
export async function usuarioIdDe(req: Request): Promise<number | null> {
  const user = authUserDe(req);
  const login = loginDe(user);
  if (!user || !login) return null;
  const emCache = cache.get(login);
  if (emCache !== undefined) return emCache;
  try {
    const nome = String(user.name || login).trim() || login;
    const r = await pool.query(
      `INSERT INTO ${T.usuario} (login, nome, senha_hash, perfil)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (login) DO UPDATE SET nome = EXCLUDED.nome
       RETURNING id`,
      [login, nome, SENHA_SSO, perfilDe(user)],
    );
    const id = r.rows[0].id as number;
    cache.set(login, id);
    return id;
  } catch (e: any) {
    console.error("Acertar: não foi possível registrar o usuário no cadastro do módulo:", e.message);
    return null;
  }
}
