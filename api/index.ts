import { app, startServer } from "../server.js";

let isReady = false;
let initPromise: Promise<void> | null = null;

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: any, res: any) {
  if (!isReady) {
    try {
      if (!initPromise) {
        initPromise = startServer(true);
      }
      await initPromise;
      isReady = true;
    } catch (err) {
      initPromise = null;
      console.error("Erro ao inicializar o servidor serverless na Vercel:", err);
      return res.status(503).json({
        success: false,
        error: "Serviço temporariamente indisponível ao conectar ao banco de dados. Tente novamente em instantes.",
      });
    }
  }
  return app(req, res);
}
