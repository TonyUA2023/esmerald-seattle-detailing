import 'server-only';
import { listAddons, listPackages, listVehicleSizes } from './admin-catalog';

/** Catalog data needed by the admin appointment form. */
export async function loadAppointmentFormData() {
  const [packages, sizes, addons] = await Promise.all([listPackages(), listVehicleSizes(), listAddons()]);
  return {
    packages,
    sizes: sizes.map((z) => ({ id: z.id, name: z.name, shortName: z.shortName, active: z.active })),
    addons,
  };
}
