import type { PluggyConnect as PluggyConnectClass } from "pluggy-connect-sdk";

/**
 * Resuelve el constructor de PluggyConnect de forma segura tanto si Webpack/ESM
 * expone export nombrado (`mod.PluggyConnect`) como default (`mod.default`).
 */
export async function loadPluggyConnectConstructor(): Promise<typeof PluggyConnectClass> {
  const mod = (await import("pluggy-connect-sdk")) as unknown as {
    PluggyConnect?: typeof PluggyConnectClass;
    default?: typeof PluggyConnectClass | { PluggyConnect?: typeof PluggyConnectClass };
  };

  const resolved =
    mod.PluggyConnect ??
    (typeof mod.default === "function" ? mod.default : mod.default?.PluggyConnect);

  if (typeof resolved !== "function") {
    throw new Error("No se pudo inicializar el widget de Pluggy Connect en el navegador.");
  }

  return resolved;
}
