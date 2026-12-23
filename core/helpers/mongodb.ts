import { MongoClient, ServerApiVersion } from "mongodb";

declare global {
  // Una sola conexión por proceso (también con recarga en caliente en dev)
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

/**
 * Conexión a MongoDB, abierta hasta que alguien la pide. No conectar al importar:
 * el build importa las rutas y, si MongoDB no responde, tumbaría el despliegue.
 */
export function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return Promise.reject(new Error("MONGODB_URI no está definida"));

  global._mongoClientPromise ??= new MongoClient(uri, {
    serverApi: {
      version: ServerApiVersion.v1,
      strict: true,
      deprecationErrors: true,
    },
  })
    .connect()
    .catch((err) => {
      // Sin esto, un fallo pasajero dejaría la conexión rota para siempre.
      global._mongoClientPromise = undefined;
      throw err;
    });
  return global._mongoClientPromise;
}
