import { httpsCallable } from 'firebase/functions'
import { functions } from './firebase'

const PLATFORM_FUNCTIONS = {
  mobile_de: { publish: 'publishMobileDe', delete: 'deleteMobileDe' },
  facebook: { publish: 'publishMetaCatalog', delete: 'deleteMetaCatalog' },
  autotrader_uk: { publish: 'publishAutoTraderUK', delete: null },
  ubiflow: { publish: 'publishUbiflow', delete: 'deleteUbiflow' },
  olx_group: { publish: 'publishOlxGroup', delete: null },
}

export async function publishVehicle(platform, vehicle, adText, extra = {}) {
  const cfg = PLATFORM_FUNCTIONS[platform]
  if (!cfg) throw new Error(`Plateforme inconnue : ${platform}`)
  const fn = httpsCallable(functions, cfg.publish)
  const result = await fn({ vehicle, adText, ...extra })
  return result.data
}

export async function deleteVehicleAd(platform, adId) {
  const cfg = PLATFORM_FUNCTIONS[platform]
  if (!cfg?.delete) throw new Error(`Suppression non supportée pour : ${platform}`)
  const fn = httpsCallable(functions, cfg.delete)
  const result = await fn({ adId })
  return result.data
}

export async function getIntegrationStatus() {
  const fn = httpsCallable(functions, 'getIntegrationStatus')
  const result = await fn({})
  return result.data
}
