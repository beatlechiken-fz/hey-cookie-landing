import {
  FACTOR_GELATINA_POR_LITRO,
  findCostoGelatina,
  type GelatinaCatalogo,
  type GelatinaCotizadorConfig,
  type GelatinaCostoDesglose,
} from "../entities/GelatinaCotizador.entity";
import {
  CARGO_DECORACION,
  type PastelConfigCatalogo,
} from "../entities/PastelPersonalizado.entity";

/**
 * Única fórmula de las gelatinas armadas: la usan el cotizador del admin y
 * "Arma tu gelatina" del sitio (que además suma su empaque). Los sabores con
 * precio entran como en el pastel: los de cobertura y relleno en la base
 * estructural, el del jarabe junto al jarabe.
 */

export function calcularCostoGelatina(
  gelatinas: GelatinaCatalogo[],
  config: GelatinaCotizadorConfig,
  catalogo: PastelConfigCatalogo,
): GelatinaCostoDesglose {
  const { categoria } = config;

  const costoBaseAgua       = config.litrosAgua       * findCostoGelatina(gelatinas, categoria,  "agua");
  const costoBaseLeche      = config.litrosLeche      * findCostoGelatina(gelatinas, categoria,  "leche");
  const costoBaseTresLeches = config.litrosTresLeches * findCostoGelatina(gelatinas, "clasica",  "tres_leches");
  const costoBaseQuesoCrema = config.litrosQuesoCrema * findCostoGelatina(gelatinas, categoria,  "queso_crema");
  const costoBaseYogurt     = config.litrosYogurt     * findCostoGelatina(gelatinas, categoria,  "yogurt");
  const costoBaseTotal      = costoBaseAgua + costoBaseLeche + costoBaseTresLeches + costoBaseQuesoCrema + costoBaseYogurt;

  const totalLitros    = config.litrosAgua + config.litrosLeche + config.litrosTresLeches + config.litrosQuesoCrema + config.litrosYogurt;
  const factorOpciones = totalLitros * FACTOR_GELATINA_POR_LITRO;

  const find = <T extends { id: string }>(arr: T[], id: string | null | undefined) =>
    !id || id === "ninguno" ? undefined : arr.find((x) => x.id === id);

  const jar = find(catalogo.jarabes, config.jarabeId);

  const precioSabor = (lista: { id: string; precio: number | null }[], id: string | null | undefined) =>
    lista.find((s) => s.id === id)?.precio ?? 0;

  const costoCobertura = (config.coberturas ?? []).reduce((sum, sel) => {
    const cob = find(catalogo.coberturas, sel.coberturaId);
    return (
      sum +
      (cob ? cob.costoTotal * factorOpciones * (sel.factor ?? 1) : 0) +
      precioSabor(catalogo.saboresCobertura, sel.saborCoberturaId)
    );
  }, 0);
  const costoRelleno = (config.rellenos ?? []).reduce((sum, sel) => {
    const rel = find(catalogo.coberturas, sel.rellenoId);
    return (
      sum +
      (rel ? rel.costoTotal * factorOpciones * (sel.factor ?? 1) : 0) +
      precioSabor(catalogo.saboresCobertura, sel.saborRellenoId)
    );
  }, 0);
  const costoJarabe =
    (jar ? jar.costoTotal * factorOpciones : 0) +
    precioSabor(catalogo.saboresJarabe, config.saborJarabeId);

  // Igual que en CalcularCostosDesgloce: un override de gramaje (sel.cantidad)
  // es el valor final para esta orden, ya no escala con factorOpciones.
  const costoToppings = (config.toppings ?? [])
    .filter((sel) => sel.ingredienteId && sel.ingredienteId !== "ninguno")
    .reduce((sum, sel) => {
      const t = catalogo.toppings.find((x) => x.ingredienteId === sel.ingredienteId);
      if (!t || t.costoUnidadMinima == null) return sum;
      const cantidadBase = sel.cantidad ?? t.cantidad;
      if (cantidadBase == null) return sum;
      return sum + cantidadBase * t.costoUnidadMinima * factorOpciones;
    }, 0);

  const lic = catalogo.licores.find((l) => l.ingredienteId === config.licorId);
  const costoLicor = lic && lic.cantidad != null && lic.costoUnidadMinima != null
    ? lic.cantidad * lic.costoUnidadMinima * factorOpciones : 0;

  const costoEmpaques = (config.empaqueIds ?? [])
    .filter((e) => e && e !== "ninguno")
    .reduce((sum, eid) => {
      const emp = catalogo.empaques.find((e) => e.id === eid);
      return sum + (emp ? emp.precio : 0);
    }, 0);

  const costoOrnamentos = (config.ornamentos ?? [])
    .filter((sel) => sel.ornamentoId && sel.ornamentoId !== "ninguno")
    .reduce((sum, sel) => {
      const orn = catalogo.ornamentos?.find((o) => o.id === sel.ornamentoId);
      return sum + (orn ? orn.precio * (sel.cantidad ?? 1) : 0);
    }, 0);

  const transferItem = catalogo.toppings.find((t) => t.nombre?.toLowerCase().includes("transfer"));
  const blondaItem   = catalogo.empaques.find((e) => e.nombre?.toLowerCase().includes("blonda"));
  const costoTransfer = config.conTransfer && transferItem
    ? (transferItem.cantidad ?? 0) * (transferItem.costoUnidadMinima ?? 0) : 0;
  const costoBlonda = config.conBlonda && blondaItem ? blondaItem.precio : 0;

  const costoInsumos =
    costoBaseTotal + costoCobertura + costoRelleno + costoJarabe +
    costoToppings + costoLicor + costoEmpaques + costoOrnamentos + costoTransfer + costoBlonda;

  const baseEstructural = costoBaseTotal + costoCobertura + costoRelleno;
  const baseConOpciones = baseEstructural + costoJarabe;

  const servicios   = baseEstructural * 0.1;
  const manoDeObra  = Math.max(60, baseEstructural * 0.25);
  const utilidad    = baseConOpciones * 0.9;

  const costoProduccionTotal = costoInsumos + servicios + manoDeObra + utilidad;
  const cargoDecoracion = CARGO_DECORACION;

  return {
    totalLitros,
    factorOpciones,
    costoBaseAgua,
    costoBaseLeche,
    costoBaseTresLeches,
    costoBaseQuesoCrema,
    costoBaseYogurt,
    costoBaseTotal,
    costoCobertura,
    costoRelleno,
    costoJarabe,
    costoToppings,
    costoLicor,
    costoEmpaques,
    costoOrnamentos,
    costoTransfer,
    costoBlonda,
    costoInsumos,
    servicios,
    manoDeObra,
    utilidad,
    costoProduccionTotal,
    cargoDecoracion,
    precioSugerido: costoProduccionTotal + cargoDecoracion,
  };
}
