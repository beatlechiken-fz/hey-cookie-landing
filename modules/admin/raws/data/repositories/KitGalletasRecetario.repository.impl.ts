import type { KitGalletasRecetarioRepository } from "../../domain/repositories/KitGalletasRecetario.repository";
import type {
  KitGalletasRecetario,
  UpdateKitGalletasDTO,
} from "../../domain/entities/KitGalletasRecetario.entity";
import { KitGalletasRecetarioSupabaseDatasource } from "../datasources/KitGalletasRecetarioSupabase.datasource";

export class KitGalletasRecetarioRepositoryImpl implements KitGalletasRecetarioRepository {
  private ds = new KitGalletasRecetarioSupabaseDatasource();

  get(): Promise<KitGalletasRecetario> {
    return this.ds.get();
  }
  update(dto: UpdateKitGalletasDTO): Promise<KitGalletasRecetario> {
    return this.ds.update(dto);
  }
}
