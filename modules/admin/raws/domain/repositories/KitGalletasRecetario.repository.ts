import type {
  KitGalletasRecetario,
  UpdateKitGalletasDTO,
} from "../entities/KitGalletasRecetario.entity";

export interface KitGalletasRecetarioRepository {
  get(): Promise<KitGalletasRecetario>;
  update(dto: UpdateKitGalletasDTO): Promise<KitGalletasRecetario>;
}
