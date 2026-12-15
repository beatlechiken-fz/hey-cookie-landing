import type { KitGalletasRecetarioRepository } from "../repositories/KitGalletasRecetario.repository";
import type {
  UpdateKitGalletasDTO,
  UpdateKitRecetaDTO,
} from "../entities/KitGalletasRecetario.entity";

export class GetKitGalletasRecetarioUseCase {
  constructor(private repo: KitGalletasRecetarioRepository) {}
  execute() {
    return this.repo.get();
  }
}

function validarReceta(nombre: string, r: UpdateKitRecetaDTO) {
  if (!r.nombre?.trim()) throw new Error(`La receta de ${nombre} necesita nombre`);
  if (!(r.rindeGalletas > 0)) throw new Error(`La receta de ${nombre} debe rendir al menos 1 galleta`);
  if (!r.ingredientes.some((i) => i.cantidad > 0))
    throw new Error(`La receta de ${nombre} necesita al menos un ingrediente`);
}

export class UpdateKitGalletasRecetarioUseCase {
  constructor(private repo: KitGalletasRecetarioRepository) {}
  execute(dto: UpdateKitGalletasDTO) {
    const a = dto.ajustes;
    if (!Number.isInteger(a.minGalletas) || a.minGalletas < 1)
      throw new Error("El mínimo de galletas debe ser un entero de 1 o más");
    if (!Number.isInteger(a.maxGalletas) || a.maxGalletas < a.minGalletas)
      throw new Error("El máximo de galletas no puede ser menor al mínimo");
    if (!(a.manoDeObraMinimo >= 0)) throw new Error("La mano de obra no puede ser negativa");
    if (!(a.gramosMaxManga > 0)) throw new Error("Los gramos por manga deben ser mayores a 0");
    if (!(a.diametroCm > 0)) throw new Error("El diámetro debe ser mayor a 0");
    validarReceta("masa", dto.masa);
    validarReceta("royal", dto.royal);
    return this.repo.update(dto);
  }
}
