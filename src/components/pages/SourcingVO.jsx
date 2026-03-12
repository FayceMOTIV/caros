import { useState, useEffect, useMemo } from 'react'
import useStore from '../../stores/useStore'
import { subscribe, create, remove, update, uploadPhoto, auth } from '../../services/firebase'
import Card from '../ui/Card'
import Button from '../ui/Button'
import Badge from '../ui/Badge'
import Input from '../ui/Input'
import Modal from '../ui/Modal'

// ─── URL builder helper ────────────────────────────────────────────────────

const qb = (base, map, c) => {
  const p = new URLSearchParams()
  Object.entries(map).forEach(([k, fn]) => {
    const v = fn(c)
    if (v !== null && v !== undefined && v !== '') p.set(k, String(v))
  })
  const qs = p.toString()
  return qs ? `${base}?${qs}` : base
}

const FUEL = {
  lbc: { Diesel: 'diesel', Essence: 'essence', Hybride: 'hybride', 'Électrique': 'electrique', GPL: 'gpl' },
  as24: { Diesel: 'D', Essence: 'B', Hybride: 'H', 'Électrique': 'E', GPL: 'L' },
  lc: { Diesel: 'DIESEL', Essence: 'ESSENCE', Hybride: 'HYBRIDE', 'Électrique': 'ELECTRIQUE', GPL: 'GPL' },
  gb: { Diesel: 'Diesel', Essence: 'Petrol', Hybride: 'Hybrid', 'Électrique': 'Electric', GPL: 'LPG' },
  de: { Diesel: 'DIESEL', Essence: 'BENZIN', Hybride: 'HYBRID', 'Électrique': 'ELEKTRO', GPL: 'AUTOGAS' },
  es: { Diesel: 'diesel', Essence: 'gasolina', Hybride: 'hibrido', 'Électrique': 'electrico' },
}

// ─── Builders spécialisés ──────────────────────────────────────────────────

const buildLeBonCoin = (c) => qb('https://www.leboncoin.fr/voitures/offres/', {
  category: () => '2',
  brand: c => c.marque?.toLowerCase(),
  model: c => c.modele?.toLowerCase(),
  mileage: c => c.kmMax ? `0-${c.kmMax}` : '',
  fuel: c => FUEL.lbc[c.carburant],
  regdate: c => (c.anneeMin || c.anneeMax) ? `${c.anneeMin || '2000'}-${c.anneeMax || new Date().getFullYear()}` : '',
  locations: c => REGIONS.find(r => r.label === c.region)?.lbc,
}, c)

const buildLaCentrale = (c) => qb('https://www.lacentrale.fr/listing', {
  makesModelsCommercialNames: c => c.marque ? `${c.marque.toUpperCase()}${c.modele ? ':' + c.modele.toUpperCase() : ''}` : '',
  yearMin: c => c.anneeMin,
  yearMax: c => c.anneeMax,
  mileageMax: c => c.kmMax,
  energies: c => FUEL.lc[c.carburant],
  regions: c => REGIONS.find(r => r.label === c.region)?.lc,
}, c)

const buildAS24 = (tld, cy) => (c) => {
  let base = `https://www.autoscout24.${tld}/lst`
  if (c.marque) base += `/${encodeURIComponent(c.marque.toLowerCase())}`
  if (c.marque && c.modele) base += `/${encodeURIComponent(c.modele.toLowerCase())}`
  return qb(base, {
    cy: () => cy,
    fregfrom: c => c.anneeMin,
    fregto: c => c.anneeMax,
    kmto: c => c.kmMax,
    fuel: c => FUEL.as24[c.carburant],
  }, c)
}

const buildParuVendu = (c) => {
  const q = [c.marque, c.modele, c.carburant, c.anneeMin].filter(Boolean).join(' ')
  return `https://www.paruvendu.fr/auto-moto-bateau/voiture/${q ? `?ms=${encodeURIComponent(q)}` : ''}`
}

const buildAutoTraderUK = (c) => qb('https://www.autotrader.co.uk/car-search', {
  make: c => c.marque?.toUpperCase(),
  model: c => c.modele?.toUpperCase(),
  'year-from': c => c.anneeMin,
  'maximum-mileage': c => c.kmMax,
  'fuel-type': c => FUEL.gb[c.carburant],
}, c)

const buildCochesNet = (c) => qb('https://www.coches.net/segunda-mano/', {
  ma: c => c.marque?.toUpperCase(),
  mo: c => c.modele?.toUpperCase(),
  ay_ini: c => c.anneeMin,
  ay_fin: c => c.anneeMax,
  kmt: c => c.kmMax,
  com: c => FUEL.es[c.carburant],
}, c)

const buildOtomoto = (c) => {
  const base = c.marque
    ? `https://www.otomoto.pl/osobowe/${c.marque.toLowerCase()}${c.modele ? '/' + c.modele.toLowerCase() : ''}`
    : 'https://www.otomoto.pl/osobowe/'
  const p = new URLSearchParams()
  if (c.anneeMin) p.set('search[filter_float_year:from]', c.anneeMin)
  if (c.kmMax) p.set('search[filter_float_mileage:to]', c.kmMax)
  const qs = p.toString()
  return qs ? `${base}?${qs}` : base
}

const buildMarktplaats = (c) => qb('https://www.marktplaats.nl/l/auto-s/p/1/', {
  query: c => [c.marque, c.modele].filter(Boolean).join(' '),
  yearFrom: c => c.anneeMin,
  mileageTo: c => c.kmMax,
}, c)

const buildFinn = (c) => qb('https://www.finn.no/mobility/car/search.html', {
  make: c => c.marque?.toUpperCase(),
  year_from: c => c.anneeMin,
  mileage_to: c => c.kmMax,
}, c)

const buildBilbasen = (c) => {
  const base = `https://www.bilbasen.dk/brugt/bil${c.marque ? `/${c.marque.toLowerCase()}` : ''}${c.marque && c.modele ? `-${c.modele.toLowerCase()}` : ''}`
  return qb(base, {
    YearFrom: c => c.anneeMin,
    MileageTo: c => c.kmMax,
  }, c)
}

const buildBlocket = (c) => {
  const q = [c.marque, c.modele].filter(Boolean).join('+')
  return `https://www.blocket.se/bilar${q ? `?q=${q}&st=s` : ''}`
}

const buildWillhaben = (c) => qb('https://www.willhaben.at/iad/auto/gebrauchtwagenmarkt/', {
  MAKE: c => c.marque?.toUpperCase(),
  MODEL: c => c.modele?.toUpperCase(),
  MILEAGE_TO: c => c.kmMax,
  YEAR_MODEL_FROM: c => c.anneeMin,
  YEAR_MODEL_TO: c => c.anneeMax,
}, c)

const buildStandVirtual = (c) => {
  const base = `https://www.standvirtual.com/carros${c.marque ? `/${c.marque.toLowerCase()}` : ''}${c.marque && c.modele ? `/${c.modele.toLowerCase()}` : ''}/`
  const p = new URLSearchParams()
  if (c.anneeMin) p.set('search[filter_float_year:from]', c.anneeMin)
  if (c.kmMax) p.set('search[filter_float_mileage:to]', c.kmMax)
  const qs = p.toString()
  return qs ? `${base}?${qs}` : base
}

const buildMobileDe = (c) => qb('https://suchen.mobile.de/fahrzeuge/search.html', {
  dam: () => '0',
  isSearchRequest: () => 'true',
  vc: () => 'Car',
  sfmr: () => 'false',
  yl: c => c.anneeMin && c.anneeMax ? `${c.anneeMin};${c.anneeMax}` : c.anneeMin ? `${c.anneeMin};` : '',
  mlx: c => c.kmMax,
  ft: c => FUEL.de[c.carburant],
}, c)

// ─── Régions & carburants ─────────────────────────────────────────────────

const REGIONS = [
  { label: 'Auvergne-Rhône-Alpes', lbc: 'd_01,d_07,d_26,d_38,d_42,d_43,d_63,d_69,d_73,d_74', lc: 'Auvergne-Rhône-Alpes', as24: 'R-AU' },
  { label: 'Île-de-France', lbc: 'd_75,d_77,d_78,d_91,d_92,d_93,d_94,d_95', lc: 'Île-de-France', as24: 'R-IF' },
  { label: 'Provence-Alpes-Côte d\'Azur', lbc: 'd_04,d_05,d_06,d_13,d_83,d_84', lc: 'Provence-Alpes-Côte d\'Azur', as24: 'R-PA' },
  { label: 'Occitanie', lbc: 'd_09,d_11,d_12,d_30,d_31,d_32,d_34,d_46,d_48,d_65,d_66,d_81,d_82', lc: 'Occitanie', as24: 'R-OC' },
  { label: 'Nouvelle-Aquitaine', lbc: 'd_16,d_17,d_19,d_23,d_24,d_33,d_40,d_47,d_64,d_79,d_86,d_87', lc: 'Nouvelle-Aquitaine', as24: 'R-NA' },
  { label: 'Grand Est', lbc: 'd_08,d_10,d_51,d_52,d_54,d_55,d_57,d_67,d_68,d_88', lc: 'Grand Est', as24: 'R-GE' },
  { label: 'Hauts-de-France', lbc: 'd_02,d_59,d_60,d_62,d_80', lc: 'Hauts-de-France', as24: 'R-HF' },
  { label: 'Normandie', lbc: 'd_14,d_27,d_50,d_61,d_76', lc: 'Normandie', as24: 'R-NO' },
  { label: 'Bretagne', lbc: 'd_22,d_29,d_35,d_56', lc: 'Bretagne', as24: 'R-BR' },
  { label: 'Pays de la Loire', lbc: 'd_44,d_49,d_53,d_72,d_85', lc: 'Pays de la Loire', as24: 'R-PL' },
  { label: 'Centre-Val de Loire', lbc: 'd_18,d_28,d_36,d_37,d_41,d_45', lc: 'Centre-Val de Loire', as24: 'R-CE' },
  { label: 'Bourgogne-Franche-Comté', lbc: 'd_21,d_25,d_39,d_58,d_70,d_71,d_89,d_90', lc: 'Bourgogne-Franche-Comté', as24: 'R-BF' },
  { label: 'France entière', lbc: '', lc: '', as24: '' },
]

const CARBURANTS = [
  { label: 'Diesel', lbc: 'diesel', lc: 'DIESEL', as24: 'D' },
  { label: 'Essence', lbc: 'essence', lc: 'ESSENCE', as24: 'B' },
  { label: 'Hybride', lbc: 'hybride', lc: 'HYBRIDE', as24: 'H' },
  { label: 'Électrique', lbc: 'electrique', lc: 'ELECTRIQUE', as24: 'E' },
  { label: 'GPL', lbc: 'gpl', lc: 'GPL', as24: 'L' },
]

// ─── Sites France (33) ────────────────────────────────────────────────────

const SITES_FRANCE = [
  // Généralistes
  { key: 'leboncoin', name: 'LeBonCoin', color: '#F97316', cat: 'Généraliste', buildUrl: buildLeBonCoin },
  { key: 'facebook', name: 'Facebook Marketplace', color: '#1877F2', cat: 'Généraliste', buildUrl: () => 'https://www.facebook.com/marketplace/vehicles' },
  { key: 'paruvendu', name: 'ParuVendu', color: '#8B5CF6', cat: 'Généraliste', buildUrl: buildParuVendu },
  { key: 'pap', name: 'PAP.fr', color: '#6B7280', cat: 'Particuliers', buildUrl: (c) => qb('https://www.pap.fr/voiture', { marque: c => c.marque, modele: c => c.modele }, c) },
  { key: 'vivastreet', name: 'VivaStreet', color: '#EC4899', cat: 'Généraliste', buildUrl: (c) => `https://www.vivastreet.com/voitures${c.marque ? `/q/${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
  { key: 'olx', name: 'OLX.fr', color: '#F97316', cat: 'Généraliste', buildUrl: () => 'https://www.olx.fr/voitures/' },
  // Occasion spécialisés
  { key: 'lacentrale', name: 'La Centrale', color: '#2563EB', cat: 'Occasion', buildUrl: buildLaCentrale },
  { key: 'autoscout24', name: 'AutoScout24', color: '#10B981', cat: 'Occasion', buildUrl: buildAS24('fr', 'F') },
  { key: 'largus', name: 'L\'Argus', color: '#EF4444', cat: 'Occasion', buildUrl: (c) => qb('https://occasion.largus.fr/annonce/occasion/', { marque: c => c.marque?.toUpperCase(), modele: c => c.modele?.toUpperCase(), kmMax: c => c.kmMax, anneeDe: c => c.anneeMin }, c) },
  { key: 'leparking', name: 'Le Parking', color: '#F59E0B', cat: 'Occasion', buildUrl: (c) => `https://www.leparking.fr/voiture-occasion${c.marque ? `/${c.marque.toLowerCase()}` : ''}${c.marque && c.modele ? `/${c.modele.toLowerCase()}` : ''}.html` },
  { key: 'autoreflex', name: 'AutoReflex', color: '#10B981', cat: 'Occasion', buildUrl: (c) => `https://www.autoreflex.com${c.marque ? `/voiture-occasion/${c.marque.toLowerCase()}` : '/voiture-occasion'}/` },
  { key: 'automobile', name: 'Automobile.fr', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => qb('https://annonces.automobile.fr/occasion/', { marque: c => c.marque, modele: c => c.modele }, c) },
  { key: 'autouncle', name: 'AutoUncle', color: '#3B82F6', cat: 'Comparateur', buildUrl: (c) => `https://www.autouncle.fr/fr/voitures-occasion${c.marque ? `/${c.marque.toLowerCase()}` : ''}${c.marque && c.modele ? `/${c.modele.toLowerCase()}` : ''}/` },
  { key: 'heycar', name: 'Heycar', color: '#111827', cat: 'Occasion', buildUrl: (c) => qb('https://www.heycar.fr/voitures-d-occasion', { marque: c => c.marque, modele: c => c.modele, anneeMin: c => c.anneeMin }, c) },
  { key: 'cargurus', name: 'CarGurus', color: '#EF4444', cat: 'Comparateur', buildUrl: (c) => `https://www.cargurus.fr/Cars/lst${c.marque ? `?localSearchFormNationalAvg=false&inventorySearchWidgetType=AUTO&zip=75000&makeList=${encodeURIComponent(c.marque)}${c.modele ? '&modelList=' + encodeURIComponent(c.modele) : ''}` : ''}` },
  { key: 'gocar', name: 'GoCar', color: '#059669', cat: 'Comparateur', buildUrl: (c) => qb('https://www.gocar.fr/occasions', { marque: c => c.marque, modele: c => c.modele }, c) },
  { key: 'meilleurauto', name: 'MeilleurAuto', color: '#F59E0B', cat: 'Comparateur', buildUrl: (c) => `https://www.meilleurauto.com/voitures-occasion${c.marque ? `/marque/${c.marque.toLowerCase()}/` : '/'}` },
  { key: 'ouestfrance', name: 'OuestFrance Auto', color: '#1D4ED8', cat: 'Régional', buildUrl: (c) => `https://www.ouestfrance-auto.com/voitures/occasions/${c.marque ? c.marque.toLowerCase() + '/' : ''}` },
  { key: 'caradisiac', name: 'Caradisiac', color: '#374151', cat: 'Médias', buildUrl: (c) => `https://occasion.caradisiac.com/voiture-occasion/${c.marque ? c.marque.toLowerCase() + '/' : ''}` },
  { key: 'turbo', name: 'Turbo.fr', color: '#EF4444', cat: 'Médias', buildUrl: (c) => qb('https://www.turbo.fr/annonces/voiture-occasion', { marque: c => c.marque, modele: c => c.modele }, c) },
  { key: 'automoto', name: 'AutoMoto', color: '#6B7280', cat: 'Médias', buildUrl: (c) => `https://www.automoto.fr/annonces/occasion/${c.marque ? c.marque.toLowerCase() + '/' : ''}` },
  // Online dealers
  { key: 'aramisauto', name: 'Aramisauto', color: '#7C3AED', cat: 'Online dealer', buildUrl: (c) => `https://www.aramisauto.com/voitures-occasion/${c.marque ? c.marque.toLowerCase() + '/' : ''}` },
  { key: 'autohero', name: 'AutoHero', color: '#1a1a2e', cat: 'Online dealer', buildUrl: (c) => `https://www.autohero.com/fr/used-cars${c.marque ? `/?make=${encodeURIComponent(c.marque)}${c.modele ? '&model=' + encodeURIComponent(c.modele) : ''}` : '/'}` },
  { key: 'spoticar', name: 'Spoticar', color: '#0EA5E9', cat: 'Online dealer', buildUrl: (c) => `https://www.spoticar.fr/vehicules-occasion${c.marque ? `?marque=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'autosphere', name: 'AutoSphere', color: '#374151', cat: 'Dealer group', buildUrl: (c) => `https://www.autosphere.fr/annonces-voitures-occasion${c.marque ? `?marque=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'carnext', name: 'CarNext', color: '#2563EB', cat: 'Online dealer', buildUrl: (c) => `https://www.carnext.fr/cars${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'carizy', name: 'Carizy', color: '#06B6D4', cat: 'Intermédiaire', buildUrl: (c) => `https://www.carizy.com/voiture-occasion${c.marque ? `?marque=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'capcar', name: 'CapCar', color: '#F97316', cat: 'Intermédiaire', buildUrl: (c) => `https://www.capcar.fr/voiture-occasion${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'yescar', name: 'Yescar', color: '#10B981', cat: 'Online dealer', buildUrl: () => 'https://www.yescar.fr/' },
  { key: 'cardoen', name: 'Cardoen', color: '#E11D48', cat: 'Dealer group', buildUrl: (c) => `https://www.cardoen.fr/voitures-d-occasion${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'zoomcar', name: 'Zoomcar', color: '#059669', cat: 'Pro', buildUrl: (c) => `https://www.zoomcar.fr/voitures${c.marque ? `?marque=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'avatacar', name: 'Avatacar', color: '#8B5CF6', cat: 'Occasion', buildUrl: (c) => `https://www.avatacar.com${c.marque ? `/voiture-occasion/${c.marque.toLowerCase()}/` : '/'}` },
  { key: 'tradecar', name: 'TradeCard', color: '#374151', cat: 'Pro', buildUrl: (c) => `https://www.tradecar.eu/fr${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
]

// ─── Sites Europe (13 pays) ───────────────────────────────────────────────

const PAYS_EUROPE = [
  {
    code: 'de', flag: '🇩🇪', label: 'Allemagne',
    sites: [
      { key: 'mobile_de', name: 'Mobile.de', color: '#1a1a2e', cat: '#1 Allemagne', buildUrl: buildMobileDe },
      { key: 'as24_de', name: 'AutoScout24.de', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('de', 'D') },
      { key: 'kleinanzeigen', name: 'Kleinanzeigen.de', color: '#EAB308', cat: 'Généraliste', buildUrl: (c) => `https://www.kleinanzeigen.de/s-autos/${c.marque ? encodeURIComponent(c.marque.toLowerCase()) + '/' : ''}k0c216` },
      { key: 'heycar_de', name: 'HeyBuyCar.de', color: '#111827', cat: 'VW Group', buildUrl: (c) => `https://www.heycar.de/gebrauchtwagen${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autouncle_de', name: 'AutoUncle.de', color: '#2563EB', cat: 'Comparateur', buildUrl: (c) => `https://www.autouncle.de/de/gebrauchtwagen${c.marque ? `/${c.marque.toLowerCase()}` : ''}/` },
      { key: 'gebrauchtwagen_de', name: 'Gebrauchtwagen.de', color: '#6B7280', cat: 'Occasion', buildUrl: (c) => `https://www.gebrauchtwagen.de${c.marque ? `/autos/${c.marque.toLowerCase()}/` : '/'}` },
      { key: 'cargurus_de', name: 'CarGurus.de', color: '#EF4444', cat: 'Comparateur', buildUrl: (c) => `https://www.cargurus.de/Autos/lst${c.marque ? `?makeList=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autohero_de', name: 'AutoHero.de', color: '#374151', cat: 'Online dealer', buildUrl: (c) => `https://www.autohero.com/de/gebrauchtwagen${c.marque ? `/?make=${encodeURIComponent(c.marque)}` : '/'}` },
    ],
  },
  {
    code: 'gb', flag: '🇬🇧', label: 'Royaume-Uni',
    sites: [
      { key: 'autotrader_uk', name: 'AutoTrader', color: '#EF4444', cat: '#1 UK', buildUrl: buildAutoTraderUK },
      { key: 'motors_uk', name: 'Motors.co.uk', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => qb('https://www.motors.co.uk/search/', { make: c => c.marque, model: c => c.modele, 'from-year': c => c.anneeMin, 'to-mileage': c => c.kmMax }, c) },
      { key: 'cargurus_uk', name: 'CarGurus UK', color: '#EF4444', cat: 'Comparateur', buildUrl: (c) => `https://www.cargurus.co.uk/Cars/lst${c.marque ? `?makeList=${encodeURIComponent(c.marque)}${c.modele ? '&modelList=' + encodeURIComponent(c.modele) : ''}` : ''}` },
      { key: 'cazoo', name: 'Cazoo', color: '#7C3AED', cat: 'Online dealer', buildUrl: (c) => `https://www.cazoo.co.uk/cars${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'carwow_uk', name: 'Carwow UK', color: '#E11D48', cat: 'Comparateur', buildUrl: (c) => `https://www.carwow.co.uk/used-cars${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'parkers', name: 'Parkers.co.uk', color: '#F59E0B', cat: 'Médias', buildUrl: (c) => `https://www.parkers.co.uk/cars-for-sale${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'gumtree_uk', name: 'Gumtree Cars', color: '#00BA00', cat: 'Généraliste', buildUrl: (c) => `https://www.gumtree.com/cars${c.marque ? `?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
      { key: 'as24_uk', name: 'AutoScout24 UK', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('co.uk', 'GB') },
    ],
  },
  {
    code: 'es', flag: '🇪🇸', label: 'Espagne',
    sites: [
      { key: 'coches_net', name: 'Coches.net', color: '#EF4444', cat: '#1 Espagne', buildUrl: buildCochesNet },
      { key: 'milanuncios', name: 'MilAnuncios', color: '#F97316', cat: 'Généraliste', buildUrl: (c) => `https://www.milanuncios.com/coches-de-segunda-mano${c.marque ? `/?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : '/'}` },
      { key: 'wallapop_es', name: 'Wallapop', color: '#59CBE8', cat: 'Mobile-first', buildUrl: (c) => `https://es.wallapop.com/cars${c.marque ? `?filters_source=search_box&keywords=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
      { key: 'as24_es', name: 'AutoScout24.es', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('es', 'E') },
      { key: 'autocasion', name: 'Autocasion.com', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => qb('https://www.autocasion.com/coches-segunda-mano/buscar/', { marca: c => c.marque, modelo: c => c.modele }, c) },
      { key: 'flexicar', name: 'Flexicar', color: '#059669', cat: 'Online dealer', buildUrl: (c) => `https://www.flexicar.com/coches-segunda-mano${c.marque ? `?marca=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autouncle_es', name: 'AutoUncle.es', color: '#3B82F6', cat: 'Comparateur', buildUrl: (c) => `https://www.autouncle.es/es/coches-ocasion${c.marque ? `/${c.marque.toLowerCase()}` : ''}/` },
    ],
  },
  {
    code: 'it', flag: '🇮🇹', label: 'Italie',
    sites: [
      { key: 'subito_it', name: 'Subito.it', color: '#F97316', cat: '#1 Italie', buildUrl: (c) => `https://www.subito.it/annunci/auto/usato${c.marque ? `/?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : '/'}` },
      { key: 'as24_it', name: 'AutoScout24.it', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('it', 'I') },
      { key: 'automobile_it', name: 'Automobile.it', color: '#EF4444', cat: 'Occasion', buildUrl: (c) => `https://www.automobile.it/usato${c.marque ? `/${c.marque.toLowerCase()}` : ''}` },
      { key: 'quattroruote', name: 'Quattroruote.it', color: '#CC0000', cat: 'Médias Premium', buildUrl: (c) => `https://annunci.quattroruote.it/usato${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autosupermarket', name: 'AutoSuperMarket', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => `https://www.autosupermarket.it/usato${c.marque ? `?brand=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autohero_it', name: 'AutoHero.it', color: '#1a1a2e', cat: 'Online dealer', buildUrl: (c) => `https://www.autohero.com/it/auto-usate${c.marque ? `/?make=${encodeURIComponent(c.marque)}` : '/'}` },
    ],
  },
  {
    code: 'be', flag: '🇧🇪', label: 'Belgique',
    sites: [
      { key: '2ememain', name: '2ememain.be', color: '#F97316', cat: '#1 Belgique', buildUrl: (c) => `https://www.2ememain.be/a/voitures/${c.marque ? `q/${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}/` : ''}` },
      { key: 'as24_be', name: 'AutoScout24.be', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('be', 'B') },
      { key: 'vroom_be', name: 'Vroom.be', color: '#2563EB', cat: 'Online dealer', buildUrl: (c) => `https://www.vroom.be/fr/voitures-occasion${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'cardoen_be', name: 'Cardoen.be', color: '#E11D48', cat: 'Dealer group', buildUrl: (c) => `https://www.cardoen.be/fr/voitures-d-occasion${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autovlan', name: 'AutoVlan.be', color: '#374151', cat: 'Occasion', buildUrl: (c) => `https://www.autovlan.be/fr/voiture-occasion${c.marque ? `?marque=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'jannonce', name: 'Jannonce.be', color: '#8B5CF6', cat: 'Classifieds', buildUrl: (c) => `https://www.jannonce.be/voitures/${c.marque ? `?q=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'avatacar_be', name: 'Avatacar', color: '#8B5CF6', cat: 'Occasion', buildUrl: (c) => `https://www.avatacar.com${c.marque ? `/voiture-occasion/${c.marque.toLowerCase()}/` : '/'}` },
    ],
  },
  {
    code: 'nl', flag: '🇳🇱', label: 'Pays-Bas',
    sites: [
      { key: 'marktplaats', name: 'Marktplaats.nl', color: '#EF4444', cat: '#1 Pays-Bas', buildUrl: buildMarktplaats },
      { key: 'gaspedaal', name: 'Gaspedaal.nl', color: '#10B981', cat: 'Agrégateur', buildUrl: (c) => qb('https://www.gaspedaal.nl/', { merk: c => c.marque, type: c => c.modele, kmmax: c => c.kmMax, jmin: c => c.anneeMin }, c) },
      { key: 'autotrack', name: 'AutoTrack.nl', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => `https://www.autotrack.nl/aanbod/auto${c.marque ? `?merk=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'as24_nl', name: 'AutoScout24.nl', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('nl', 'NL') },
      { key: 'viabovag', name: 'ViaVOVAG.nl', color: '#1D4ED8', cat: 'Pros certifiés', buildUrl: (c) => `https://www.viabovag.nl/voertuig/occasion${c.marque ? `?merk=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'anwb', name: 'ANWB.nl', color: '#F59E0B', cat: 'Association auto', buildUrl: (c) => `https://www.anwb.nl/auto/occasion${c.marque ? `?merk=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'carvendo', name: 'Carvendo.nl', color: '#374151', cat: 'Online dealer', buildUrl: (c) => `https://www.carvendo.nl/occasions${c.marque ? `?brand=${encodeURIComponent(c.marque)}` : ''}` },
    ],
  },
  {
    code: 'pt', flag: '🇵🇹', label: 'Portugal',
    sites: [
      { key: 'standvirtual', name: 'StandVirtual', color: '#2563EB', cat: '#1 Portugal', buildUrl: buildStandVirtual },
      { key: 'olx_pt', name: 'OLX.pt', color: '#F97316', cat: 'Généraliste', buildUrl: (c) => `https://www.olx.pt/carros-motos-e-barcos/carros/${c.marque ? `?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
      { key: 'autosapo', name: 'Auto SAPO', color: '#EF4444', cat: 'Portail', buildUrl: (c) => `https://auto.sapo.pt/usados${c.marque ? `?marca=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'piscapisca', name: 'PiscaPisca.pt', color: '#F59E0B', cat: 'Occasion', buildUrl: (c) => `https://www.piscapisca.pt/comprar${c.marque ? `?marca=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autouncle_pt', name: 'AutoUncle.pt', color: '#3B82F6', cat: 'Comparateur', buildUrl: (c) => `https://www.autouncle.pt/pt/carros-usados${c.marque ? `/${c.marque.toLowerCase()}` : ''}/` },
      { key: 'auto_pt', name: 'Auto.pt', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => `https://www.auto.pt${c.marque ? `?marca=${encodeURIComponent(c.marque)}` : ''}` },
    ],
  },
  {
    code: 'pl', flag: '🇵🇱', label: 'Pologne',
    sites: [
      { key: 'otomoto', name: 'Otomoto.pl', color: '#EF4444', cat: '#1 Pologne', buildUrl: buildOtomoto },
      { key: 'olx_pl', name: 'OLX.pl', color: '#F97316', cat: 'Généraliste', buildUrl: (c) => `https://www.olx.pl/motoryzacja/samochody/${c.marque ? `?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
      { key: 'as24_pl', name: 'AutoScout24.pl', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('pl', 'PL') },
      { key: 'autogielda', name: 'AutoGiełda.pl', color: '#374151', cat: 'Occasion', buildUrl: (c) => `https://autogielda.pl/osobowe${c.marque ? `?marka=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autocentrum_pl', name: 'AutoCentrum.pl', color: '#2563EB', cat: 'Annonces', buildUrl: (c) => `https://www.autocentrum.pl/ogłoszenia${c.marque ? `?marka=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'allegro_pl', name: 'Allegro Moto', color: '#FF5A00', cat: 'E-commerce', buildUrl: (c) => `https://allegro.pl/listing?string=${encodeURIComponent('samochód ' + (c.marque || '') + ' ' + (c.modele || ''))}&cat=4029` },
    ],
  },
  {
    code: 'ch', flag: '🇨🇭', label: 'Suisse',
    sites: [
      { key: 'as24_ch', name: 'AutoScout24.ch', color: '#10B981', cat: '#1 Suisse', buildUrl: buildAS24('ch', 'CH') },
      { key: 'tutti', name: 'Tutti.ch', color: '#F97316', cat: 'Généraliste', buildUrl: (c) => `https://www.tutti.ch/fr/vi/auto-motocicli/automobili${c.marque ? `?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
      { key: 'comparis', name: 'Comparis.ch', color: '#2563EB', cat: 'Comparateur', buildUrl: (c) => qb('https://fr.comparis.ch/carfinder/search/form', { from: () => 'root', make: c => c.marque, model: c => c.modele, mileageTo: c => c.kmMax, yearFrom: c => c.anneeMin }, c) },
      { key: 'autolina', name: 'Autolina.ch', color: '#6B7280', cat: 'Occasion', buildUrl: (c) => `https://www.autolina.ch/fr/occasions${c.marque ? `?marke=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'justcar', name: 'JustCar.ch', color: '#374151', cat: 'Occasion', buildUrl: (c) => `https://www.justcar.ch/fr/occasions${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autokiwi', name: 'AutoKiwi.ch', color: '#22C55E', cat: 'Occasion', buildUrl: (c) => `https://www.autokiwi.ch/fr/voitures-occasion${c.marque ? `?marque=${encodeURIComponent(c.marque)}` : ''}` },
    ],
  },
  {
    code: 'at', flag: '🇦🇹', label: 'Autriche',
    sites: [
      { key: 'willhaben', name: 'Willhaben.at', color: '#2563EB', cat: '#1 Autriche', buildUrl: buildWillhaben },
      { key: 'as24_at', name: 'AutoScout24.at', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('at', 'A') },
      { key: 'gebrauchtwagen_at', name: 'Gebrauchtwagen.at', color: '#6B7280', cat: 'Occasion', buildUrl: (c) => `https://www.gebrauchtwagen.at${c.marque ? `/auto/${c.marque.toLowerCase()}/` : '/'}` },
      { key: 'car4you_at', name: 'Car4You.at', color: '#EF4444', cat: 'Occasion', buildUrl: (c) => `https://www.car4you.at/gebrauchtwagen${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autto_at', name: 'Autto.at', color: '#374151', cat: 'Occasion', buildUrl: (c) => `https://www.autto.at${c.marque ? `/autos/${c.marque.toLowerCase()}/` : '/'}` },
    ],
  },
  {
    code: 'se', flag: '🇸🇪', label: 'Suède',
    sites: [
      { key: 'blocket', name: 'Blocket.se', color: '#E11D48', cat: '#1 Suède', buildUrl: buildBlocket },
      { key: 'bytbil', name: 'Bytbil.com', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => `https://www.bytbil.com/${c.marque ? `${c.marque.toLowerCase()}/` : ''}` },
      { key: 'kvdcars', name: 'KVD Cars', color: '#1a1a2e', cat: 'Enchères', buildUrl: (c) => `https://www.kvdcars.com/used-cars${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'bilweb', name: 'Bilweb.se', color: '#374151', cat: 'Occasion', buildUrl: (c) => `https://www.bilweb.se/bilar${c.marque ? `?marke=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'bilnet', name: 'Bilnet.se', color: '#10B981', cat: 'Dealer', buildUrl: () => 'https://www.bilnet.se/' },
      { key: 'carinfo_se', name: 'Car.info', color: '#6B7280', cat: 'Agrégateur', buildUrl: (c) => `https://www.car.info/en-se/filter${c.marque ? `?brand=${encodeURIComponent(c.marque)}` : ''}` },
    ],
  },
  {
    code: 'no', flag: '🇳🇴', label: 'Norvège',
    sites: [
      { key: 'finn', name: 'Finn.no', color: '#F97316', cat: '#1 Norvège', buildUrl: buildFinn },
      { key: 'nettbil', name: 'Nettbil.no', color: '#2563EB', cat: 'Occasion', buildUrl: (c) => `https://www.nettbil.no/biler${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'billo', name: 'Billo.no', color: '#374151', cat: 'Occasion', buildUrl: (c) => `https://www.billo.no/biler${c.marque ? `?merke=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'carinfo_no', name: 'Car.info', color: '#6B7280', cat: 'Agrégateur', buildUrl: (c) => `https://www.car.info/en-no/filter${c.marque ? `?brand=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'facebook_no', name: 'Facebook Mktpl', color: '#1877F2', cat: 'Généraliste', buildUrl: () => 'https://www.facebook.com/marketplace/vehicles' },
    ],
  },
  {
    code: 'dk', flag: '🇩🇰', label: 'Danemark',
    sites: [
      { key: 'bilbasen', name: 'Bilbasen.dk', color: '#2563EB', cat: '#1 Danemark', buildUrl: buildBilbasen },
      { key: 'bilgalleri', name: 'Bilgalleri.dk', color: '#374151', cat: 'Communauté', buildUrl: (c) => `https://www.bilgalleri.dk/biler${c.marque ? `?q=${encodeURIComponent(c.marque + ' ' + (c.modele || ''))}` : ''}` },
      { key: 'dba_dk', name: 'DBA.dk', color: '#F97316', cat: 'Généraliste', buildUrl: (c) => `https://www.dba.dk/biler/personbiler${c.marque ? `?q=${encodeURIComponent(c.marque)}` : ''}` },
      { key: 'autouncle_dk', name: 'AutoUncle.dk', color: '#3B82F6', cat: 'Comparateur', buildUrl: (c) => `https://www.autouncle.dk/da/brugte-biler${c.marque ? `/${c.marque.toLowerCase()}` : ''}/` },
      { key: 'as24_dk', name: 'AutoScout24.dk', color: '#10B981', cat: 'Européen', buildUrl: buildAS24('dk', 'DK') },
    ],
  },
]

// ─── Sites Enchères & Pro ────────────────────────────────────────────────────

const SITES_ENCHERES_PRO = [
  // Enchères France
  { key: 'bca_fr', name: 'BCA France', color: '#1D4ED8', cat: 'Enchères', flag: '🇫🇷', desc: 'N°1 des enchères auto en France',
    buildUrl: (c) => `https://www.bca.com/fr-fr/acheter-vehicules/${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'alcopa', name: 'Alcopa Auction', color: '#DC2626', cat: 'Enchères', flag: '🇫🇷', desc: 'Enchères VN/VO · Pros exclusif',
    buildUrl: (c) => `https://www.alcopa-auction.fr/fr/vehicules${c.marque ? `?marque=${encodeURIComponent(c.marque.toUpperCase())}` : ''}` },
  { key: 'alliance_auto', name: 'Alliance Auto Enchères', color: '#F59E0B', cat: 'Enchères', flag: '🇫🇷', desc: 'Enchères régionales pros',
    buildUrl: () => 'https://alliance-auto-encheres.fr/resultats' },
  { key: 'openlane', name: 'Openlane (ex-ADESA)', color: '#7C3AED', cat: 'Enchères', flag: '🇪🇺', desc: 'Marketplace B2B européen',
    buildUrl: (c) => `https://www.openlane.eu/fr/search${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'euresys', name: 'Euresys Auction', color: '#059669', cat: 'Enchères', flag: '🇫🇷', desc: 'Enchères VO sectorielles',
    buildUrl: () => 'https://www.euresys.fr/ventes-aux-encheres/' },
  { key: 'aaaa_encheres', name: 'AAAA Enchères', color: '#374151', cat: 'Enchères', flag: '🇫🇷', desc: 'Enchères automobiles pros',
    buildUrl: () => 'https://www.encheresauto.fr/' },
  { key: 'autobid', name: 'AutoBid.fr', color: '#8B5CF6', cat: 'Enchères', flag: '🇫🇷', desc: 'Enchères VO en ligne',
    buildUrl: () => 'https://www.autobid.fr/' },
  // Flottes / Remarketing
  { key: 'ald_carmarket', name: 'ALD Carmarket', color: '#2563EB', cat: 'Flotte', flag: '🇫🇷', desc: 'Cession de flotte ALD Automotive',
    buildUrl: (c) => `https://www.aldcarmarket.com/fr${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'arval', name: 'Arval Remarketing', color: '#EF4444', cat: 'Flotte', flag: '🇫🇷', desc: 'VO flotte Arval · ex-location',
    buildUrl: () => 'https://www.arvalremarketing.com/fr-fr/' },
  { key: 'leaseplan', name: 'LeasePlan', color: '#10B981', cat: 'Flotte', flag: '🇫🇷', desc: 'Véhicules de leasing LeasePlan',
    buildUrl: () => 'https://fleet.leaseplan.fr/' },
  { key: 'alphabet', name: 'Alphabet Fleet', color: '#1E40AF', cat: 'Flotte', flag: '🇩🇪', desc: 'Cession flotte BMW Group',
    buildUrl: () => 'https://www.alphabet.com/fr-fr/' },
  { key: 'fleetback', name: 'Fleetback', color: '#6366F1', cat: 'Flotte', flag: '🇫🇷', desc: 'Remarketing flotte multi-marques',
    buildUrl: () => 'https://www.fleetback.com/fr' },
  { key: 'fleetzone', name: 'FleetZone', color: '#0EA5E9', cat: 'Flotte', flag: '🇪🇺', desc: 'Véhicules de flotte européens',
    buildUrl: (c) => `https://www.fleetzone.eu/fr${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  // B2B Remarketing
  { key: 'autorola', name: 'Autorola', color: '#F59E0B', cat: 'B2B', flag: '🌐', desc: 'Marketplace B2B européenne n°1',
    buildUrl: (c) => `https://www.autorola.fr/wholesale-vehicles/${c.marque ? `?make=${encodeURIComponent(c.marque.toUpperCase())}` : ''}` },
  { key: 'carnext_b2b', name: 'CarNext B2B', color: '#2563EB', cat: 'B2B', flag: '🌐', desc: 'Ex-flotte LeasePlan Europe',
    buildUrl: (c) => `https://b2b.carnext.com/fr-FR${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'kvd_cars', name: 'KVD Cars', color: '#0F172A', cat: 'B2B', flag: '🇸🇪', desc: 'Enchères nord-européennes',
    buildUrl: (c) => `https://www.kvdcars.com/used-cars${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'bca_europe', name: 'BCA Europe', color: '#1D4ED8', cat: 'B2B', flag: '🇪🇺', desc: 'BCA Group · toute l\'Europe',
    buildUrl: (c) => `https://www.bca.com/en-gb/buy-vehicles${c.marque ? `?make=${encodeURIComponent(c.marque)}` : ''}` },
  { key: 'indicata', name: 'Indicata Market', color: '#374151', cat: 'B2B', flag: '🌐', desc: 'Analyse marché VO pro',
    buildUrl: () => 'https://indicata.com/fr/' },
]

const ENCHERES_CATEGORIES = ['Enchères', 'Flotte', 'B2B']

// ─── Stock ─────────────────────────────────────────────────────────────────

const statutBadge = {
  recherche: { label: 'En recherche', variant: 'warning' },
  disponible: { label: 'Disponible', variant: 'success' },
  vendu: { label: 'Vendu', variant: 'info' },
  reserve: { label: 'Réservé', variant: 'error' },
}

const emptyForm = {
  marque: '', modele: '', immatriculation: '', annee: '', kilometrage: '',
  prixAchat: '', prixVente: '', statut: 'disponible', description: '',
  caracteristiques: { couleur: '', carburant: '', transmission: '', puissance: '' },
}

const emptyCriteres = {
  marque: '', modele: '', anneeMin: '', anneeMax: '', kmMax: '',
  carburant: '', region: '', budgetMax: '',
}

// ─── Composant ─────────────────────────────────────────────────────────────

export default function SourcingVO() {
  const { vehiculesVO, setVehiculesVO } = useStore()
  const [tab, setTab] = useState('recherche')
  const [criteres, setCriteres] = useState(emptyCriteres)
  const [modeEurope, setModeEurope] = useState(false)
  const [paysCode, setPaysCode] = useState('de')
  const [search, setSearch] = useState('')
  const [filtre, setFiltre] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [photoFiles, setPhotoFiles] = useState([])
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    const unsub = subscribe('vehicules_vo', setVehiculesVO)
    return () => unsub()
  }, [setVehiculesVO])

  const hasAnyCritere = !!(criteres.marque || criteres.modele || criteres.anneeMin || criteres.anneeMax || criteres.kmMax || criteres.carburant || criteres.region)

  const sitesActifs = useMemo(() => {
    if (modeEurope) return PAYS_EUROPE.find(p => p.code === paysCode)?.sites || []
    return SITES_FRANCE
  }, [modeEurope, paysCode])

  const sitesAvecUrls = useMemo(() => {
    const shouldShow = modeEurope || hasAnyCritere
    if (!shouldShow) return null
    return sitesActifs.map(s => ({ ...s, url: s.buildUrl(criteres) }))
  }, [sitesActifs, criteres, modeEurope, hasAnyCritere])

  const ouvrirTout = () => {
    if (!sitesAvecUrls) return
    sitesAvecUrls.forEach((s, i) => setTimeout(() => window.open(s.url, '_blank'), i * 150))
  }

  const sauvegarderRecherche = async () => {
    await create('vehicules_vo', {
      marque: criteres.marque,
      modele: criteres.modele,
      annee: Number(criteres.anneeMin) || 0,
      kilometrage: Number(criteres.kmMax) || 0,
      prixAchat: 0,
      prixVente: Number(criteres.budgetMax) || 0,
      statut: 'recherche',
      description: `Recherche : ${[criteres.carburant, criteres.region].filter(Boolean).join(', ')}`,
      photos: [],
      canauxDiffusion: [],
      caracteristiques: { carburant: criteres.carburant, couleur: '', transmission: '', puissance: '' },
    })
    setCriteres(emptyCriteres)
    setTab('stock')
  }

  const filtered = vehiculesVO
    .filter(v => filtre === 'all' || v.statut === filtre)
    .filter(v => {
      if (!search) return true
      const s = search.toLowerCase()
      return (v.marque || '').toLowerCase().includes(s) ||
        (v.modele || '').toLowerCase().includes(s) ||
        (v.immatriculation || '').toLowerCase().includes(s)
    })

  const openEdit = (v) => {
    setEditId(v.id)
    setForm({
      marque: v.marque || '', modele: v.modele || '',
      immatriculation: v.immatriculation || '', annee: v.annee?.toString() || '',
      kilometrage: v.kilometrage?.toString() || '', prixAchat: v.prixAchat?.toString() || '',
      prixVente: v.prixVente?.toString() || '', statut: v.statut || 'disponible',
      description: v.description || '',
      caracteristiques: v.caracteristiques || { couleur: '', carburant: '', transmission: '', puissance: '' },
    })
    setPhotoFiles([])
    setShowModal(true)
  }

  const closeModal = () => { setShowModal(false); setEditId(null); setForm(emptyForm); setPhotoFiles([]) }

  const handleSave = async () => {
    setSaving(true)
    try {
      const data = {
        ...form,
        annee: Number(form.annee), kilometrage: Number(form.kilometrage),
        prixAchat: Number(form.prixAchat), prixVente: Number(form.prixVente),
      }
      const uid = auth.currentUser?.uid
      if (!uid) throw new Error('Non authentifié')

      if (editId) {
        let existingPhotos = vehiculesVO.find(v => v.id === editId)?.photos || []
        if (photoFiles.length > 0) {
          const newUrls = await Promise.all(
            photoFiles.map(file => uploadPhoto(`vehicules_vo/${uid}/${editId}/${Date.now()}_${file.name}`, file))
          )
          existingPhotos = [...existingPhotos, ...newUrls]
        }
        await update('vehicules_vo', editId, { ...data, photos: existingPhotos })
      } else {
        const id = await create('vehicules_vo', { ...data, photos: [], canauxDiffusion: [] })
        if (photoFiles.length > 0) {
          const urls = await Promise.all(
            photoFiles.map(file => uploadPhoto(`vehicules_vo/${uid}/${id}/${Date.now()}_${file.name}`, file))
          )
          await update('vehicules_vo', id, { photos: urls })
        }
      }
      closeModal()
    } catch (err) {
      console.error('Erreur sauvegarde véhicule:', err)
    } finally {
      setSaving(false)
    }
  }

  const TABS = [
    { key: 'recherche', label: '🔍 Rechercher' },
    { key: 'encheres', label: '🏷️ Enchères & Pro' },
    { key: 'stock', label: '🚗 Mon stock' },
  ]

  const paysActif = PAYS_EUROPE.find(p => p.code === paysCode)

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#1F2937] pb-0">
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
              tab === t.key ? 'border-[#2563EB] text-[#F9FAFB]' : 'border-transparent text-[#9CA3AF] hover:text-[#F9FAFB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── TAB RECHERCHE ── */}
      {tab === 'recherche' && (
        <div className="space-y-4">
          {/* Toggle France / Europe */}
          <Card>
            <div className="flex items-center gap-3 mb-5">
              <button
                onClick={() => setModeEurope(false)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${!modeEurope ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB]'}`}
              >
                🇫🇷 France <span className="text-xs opacity-75">({SITES_FRANCE.length} sites)</span>
              </button>
              <button
                onClick={() => setModeEurope(true)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${modeEurope ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB]'}`}
              >
                🌍 Europe <span className="text-xs opacity-75">({PAYS_EUROPE.length} pays)</span>
              </button>
            </div>

            {/* Sélecteur pays si Europe */}
            {modeEurope && (
              <div className="flex flex-wrap gap-2 mb-5 pb-4 border-b border-[#1F2937]">
                {PAYS_EUROPE.map(p => (
                  <button
                    key={p.code}
                    onClick={() => setPaysCode(p.code)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      paysCode === p.code ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB]'
                    }`}
                  >
                    {p.flag} {p.label}
                    <span className="opacity-60">({p.sites.length})</span>
                  </button>
                ))}
              </div>
            )}

            {/* Critères de recherche */}
            <h3 className="text-sm font-semibold text-[#F9FAFB] mb-3">
              {modeEurope ? `Critères — ${paysActif?.flag} ${paysActif?.label}` : 'Critères de recherche'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
              <Input label="Marque" placeholder="Renault" value={criteres.marque} onChange={e => setCriteres({ ...criteres, marque: e.target.value })} />
              <Input label="Modèle" placeholder="Mégane" value={criteres.modele} onChange={e => setCriteres({ ...criteres, modele: e.target.value })} />
              <Input label="Année min" type="number" placeholder="2019" value={criteres.anneeMin} onChange={e => setCriteres({ ...criteres, anneeMin: e.target.value })} />
              <Input label="Année max" type="number" placeholder="2023" value={criteres.anneeMax} onChange={e => setCriteres({ ...criteres, anneeMax: e.target.value })} />
              <Input label="Km maxi" type="number" placeholder="155000" value={criteres.kmMax} onChange={e => setCriteres({ ...criteres, kmMax: e.target.value })} />
              <Input label="Budget max (€)" type="number" placeholder="12000" value={criteres.budgetMax} onChange={e => setCriteres({ ...criteres, budgetMax: e.target.value })} />
              <div>
                <label className="block text-sm font-medium text-[#9CA3AF] mb-1">Carburant</label>
                <select className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  value={criteres.carburant} onChange={e => setCriteres({ ...criteres, carburant: e.target.value })}>
                  <option value="">Tous</option>
                  {CARBURANTS.map(c => <option key={c.label} value={c.label}>{c.label}</option>)}
                </select>
              </div>
              {!modeEurope && (
                <div>
                  <label className="block text-sm font-medium text-[#9CA3AF] mb-1">Région</label>
                  <select className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    value={criteres.region} onChange={e => setCriteres({ ...criteres, region: e.target.value })}>
                    <option value="">Toute la France</option>
                    {REGIONS.filter(r => r.label !== 'France entière').map(r => <option key={r.label} value={r.label}>{r.label}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="flex gap-3 flex-wrap">
              {(hasAnyCritere || modeEurope) && (
                <>
                  <Button onClick={ouvrirTout}>
                    🚀 Tout ouvrir ({sitesAvecUrls?.length || 0} sites)
                  </Button>
                  {hasAnyCritere && !modeEurope && (
                    <Button variant="secondary" onClick={sauvegarderRecherche}>Sauvegarder la recherche</Button>
                  )}
                  <button onClick={() => setCriteres(emptyCriteres)} className="text-xs text-[#9CA3AF] hover:text-[#F9FAFB] px-3 py-2">Effacer</button>
                </>
              )}
              {!hasAnyCritere && !modeEurope && (
                <p className="text-sm text-[#6B7280] self-center">Renseignez au moins un critère pour voir les {SITES_FRANCE.length} sites français</p>
              )}
            </div>
          </Card>

          {/* Grille des sites */}
          {sitesAvecUrls && (
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-[#F9FAFB]">
                  {modeEurope ? `${paysActif?.flag} ${paysActif?.label}` : '🇫🇷 France'}
                  <span className="text-[#9CA3AF] font-normal text-sm ml-2">— {sitesAvecUrls.length} sites{hasAnyCritere && criteres.marque ? ` · ${criteres.marque}${criteres.modele ? ' ' + criteres.modele : ''}` : ''}</span>
                </h3>
                {hasAnyCritere && <span className="text-xs text-[#10B981] bg-[#10B981]/10 px-2 py-1 rounded-full">● Critères appliqués</span>}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                {sitesAvecUrls.map(s => (
                  <a
                    key={s.key}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-2.5 rounded-lg border border-[#1F2937] hover:bg-[#1F2937] bg-[#090A0F] transition-all group"
                    style={{ borderLeftColor: s.color, borderLeftWidth: '3px' }}
                  >
                    <div className="flex-1 min-w-0 mr-2">
                      <p className="text-xs font-medium text-[#F9FAFB] truncate group-hover:text-white">{s.name}</p>
                      <p className="text-[10px] text-[#6B7280] truncate">{s.cat}</p>
                    </div>
                    <span className="text-[#6B7280] group-hover:text-[#F9FAFB] text-xs flex-shrink-0">→</span>
                  </a>
                ))}
              </div>
            </Card>
          )}

          {/* Recherches en cours */}
          {vehiculesVO.filter(v => v.statut === 'recherche').length > 0 && (
            <Card>
              <h3 className="text-base font-semibold text-[#F9FAFB] mb-3">Recherches en cours</h3>
              <div className="space-y-2">
                {vehiculesVO.filter(v => v.statut === 'recherche').map(v => (
                  <div key={v.id} className="flex items-center justify-between py-2 border-b border-[#1F2937] last:border-0">
                    <div>
                      <p className="text-sm font-medium text-[#F9FAFB]">{v.marque} {v.modele} {v.annee || ''}</p>
                      <p className="text-xs text-[#9CA3AF]">
                        {v.kilometrage ? `max ${v.kilometrage.toLocaleString('fr-FR')} km` : ''} {v.description || ''}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(v)} className="text-xs text-[#9CA3AF] hover:text-[#10B981]">Trouvé →</button>
                      <button onClick={() => remove('vehicules_vo', v.id)} className="text-xs text-[#9CA3AF] hover:text-[#EF4444]">Supprimer</button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── TAB ENCHÈRES & PRO ── */}
      {tab === 'encheres' && (
        <div className="space-y-4">
          <Card>
            <p className="text-sm text-[#9CA3AF] mb-4">
              Sources professionnelles pour acheter votre stock VO : salles des ventes, cessions de flotte et plateformes B2B.
              Renseignez une marque pour filtrer les résultats sur les sites qui le supportent.
            </p>
            <div className="flex flex-wrap gap-3 items-end">
              <div className="w-40">
                <Input label="Marque" placeholder="Renault" value={criteres.marque} onChange={e => setCriteres({ ...criteres, marque: e.target.value })} />
              </div>
              <div className="w-40">
                <Input label="Modèle" placeholder="Mégane" value={criteres.modele} onChange={e => setCriteres({ ...criteres, modele: e.target.value })} />
              </div>
              <Button
                onClick={() => SITES_ENCHERES_PRO.forEach((s, i) => setTimeout(() => window.open(s.buildUrl(criteres), '_blank'), i * 150))}
              >
                🚀 Tout ouvrir ({SITES_ENCHERES_PRO.length} sources)
              </Button>
              {criteres.marque && (
                <button onClick={() => setCriteres(emptyCriteres)} className="text-xs text-[#9CA3AF] hover:text-[#F9FAFB] px-2 py-2">Effacer</button>
              )}
            </div>
          </Card>

          {ENCHERES_CATEGORIES.map(cat => {
            const sites = SITES_ENCHERES_PRO.filter(s => s.cat === cat)
            const catColors = { 'Enchères': '#EF4444', 'Flotte': '#10B981', 'B2B': '#F59E0B' }
            const catIcons = { 'Enchères': '🏷️', 'Flotte': '🚗', 'B2B': '🤝' }
            return (
              <Card key={cat}>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-base">{catIcons[cat]}</span>
                  <h3 className="text-sm font-semibold text-[#F9FAFB]">{cat}</h3>
                  <span className="text-xs text-[#6B7280] bg-[#1F2937] px-2 py-0.5 rounded-full">{sites.length} sites</span>
                  {cat === 'Enchères' && <span className="text-xs text-[#9CA3AF]">— réservé aux professionnels</span>}
                  {cat === 'Flotte' && <span className="text-xs text-[#9CA3AF]">— ex-location / leasing</span>}
                  {cat === 'B2B' && <span className="text-xs text-[#9CA3AF]">— import / remarketing Europe</span>}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                  {sites.map(s => (
                    <a
                      key={s.key}
                      href={s.buildUrl(criteres)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-lg border border-[#1F2937] hover:bg-[#1F2937] bg-[#090A0F] transition-all group"
                      style={{ borderLeftColor: s.color, borderLeftWidth: '3px' }}
                    >
                      <div className="flex-1 min-w-0 mr-2">
                        <p className="text-xs font-medium text-[#F9FAFB] truncate group-hover:text-white">{s.flag} {s.name}</p>
                        <p className="text-[10px] text-[#6B7280] truncate">{s.desc}</p>
                      </div>
                      <span className="text-[#6B7280] group-hover:text-[#F9FAFB] text-xs flex-shrink-0">→</span>
                    </a>
                  ))}
                </div>
              </Card>
            )
          })}

          <Card>
            <p className="text-xs text-[#6B7280]">
              <span className="text-[#F9FAFB] font-medium">Accès pro requis</span> — La plupart de ces plateformes nécessitent un compte professionnel (SIRET + agrément garage).
              BCA et Alcopa exigent une inscription préalable. Autorola et Openlane sont ouverts aux revendeurs auto agréés.
            </p>
          </Card>
        </div>
      )}

      {/* ── TAB STOCK ── */}
      {tab === 'stock' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="flex gap-2 flex-wrap">
              {['all', 'disponible', 'reserve', 'vendu'].map(s => (
                <button key={s} onClick={() => setFiltre(s)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${filtre === s ? 'bg-[#2563EB] text-white' : 'bg-[#1F2937] text-[#9CA3AF] hover:text-[#F9FAFB]'}`}>
                  {s === 'all' ? 'Tous' : statutBadge[s]?.label || s}
                </button>
              ))}
            </div>
            <div className="flex gap-3 w-full sm:w-auto">
              <input className="flex-1 sm:w-64 bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] placeholder-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
              <Button onClick={() => setShowModal(true)}>Ajouter</Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.filter(v => v.statut !== 'recherche').map(v => {
              const badge = statutBadge[v.statut] || { label: v.statut, variant: 'info' }
              return (
                <Card key={v.id}>
                  {v.photos?.length > 0 ? (
                    <img src={v.photos[0]} alt={`${v.marque} ${v.modele}`} className="aspect-video w-full rounded-lg object-cover mb-4" />
                  ) : (
                    <div className="aspect-video bg-[#090A0F] rounded-lg mb-4 flex items-center justify-center text-[#9CA3AF]">
                      <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    </div>
                  )}
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h3 className="font-semibold text-[#F9FAFB]">{v.marque} {v.modele}</h3>
                      <p className="text-xs text-[#9CA3AF]">{v.annee} — {v.immatriculation}</p>
                    </div>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                  <p className="text-sm text-[#9CA3AF] mb-3">{v.kilometrage?.toLocaleString('fr-FR')} km</p>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#9CA3AF]">Achat : <span className="text-[#F9FAFB]">{v.prixAchat?.toLocaleString('fr-FR')} €</span></span>
                    <span className="text-[#9CA3AF]">Vente : <span className="text-[#10B981] font-medium">{v.prixVente?.toLocaleString('fr-FR')} €</span></span>
                  </div>
                  {v.photos?.length > 1 && <p className="text-xs text-[#9CA3AF] mt-1">{v.photos.length} photos</p>}
                  <div className="flex justify-end gap-2 mt-3">
                    <button onClick={() => openEdit(v)} className="text-xs text-[#9CA3AF] hover:text-[#2563EB]">Modifier</button>
                    <button onClick={() => remove('vehicules_vo', v.id)} className="text-xs text-[#9CA3AF] hover:text-[#EF4444]">Supprimer</button>
                  </div>
                </Card>
              )
            })}
            {filtered.filter(v => v.statut !== 'recherche').length === 0 && (
              <div className="col-span-full text-center py-12 text-[#9CA3AF]">Aucun véhicule dans le stock.</div>
            )}
          </div>
        </div>
      )}

      {/* Modal ajout/modification */}
      <Modal open={showModal} onClose={closeModal}
        title={editId ? 'Modifier le véhicule' : 'Ajouter un véhicule'}
        footer={<><Button variant="secondary" onClick={closeModal}>Annuler</Button><Button onClick={handleSave} loading={saving}>Enregistrer</Button></>}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Marque" value={form.marque} onChange={e => setForm({ ...form, marque: e.target.value })} />
            <Input label="Modèle" value={form.modele} onChange={e => setForm({ ...form, modele: e.target.value })} />
            <Input label="Immatriculation" value={form.immatriculation} onChange={e => setForm({ ...form, immatriculation: e.target.value })} />
            <Input label="Année" type="number" value={form.annee} onChange={e => setForm({ ...form, annee: e.target.value })} />
            <Input label="Kilométrage" type="number" value={form.kilometrage} onChange={e => setForm({ ...form, kilometrage: e.target.value })} />
            <div>
              <label className="block text-sm font-medium text-[#9CA3AF] mb-1">Statut</label>
              <select className="w-full bg-[#090A0F] border border-[#1F2937] rounded-lg px-3 py-2 text-sm text-[#F9FAFB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                value={form.statut} onChange={e => setForm({ ...form, statut: e.target.value })}>
                <option value="disponible">Disponible</option>
                <option value="reserve">Réservé</option>
                <option value="vendu">Vendu</option>
              </select>
            </div>
            <Input label="Prix d'achat (€)" type="number" value={form.prixAchat} onChange={e => setForm({ ...form, prixAchat: e.target.value })} />
            <Input label="Prix de vente (€)" type="number" value={form.prixVente} onChange={e => setForm({ ...form, prixVente: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Couleur" value={form.caracteristiques.couleur} onChange={e => setForm({ ...form, caracteristiques: { ...form.caracteristiques, couleur: e.target.value } })} />
            <Input label="Carburant" value={form.caracteristiques.carburant} onChange={e => setForm({ ...form, caracteristiques: { ...form.caracteristiques, carburant: e.target.value } })} />
            <Input label="Transmission" value={form.caracteristiques.transmission} onChange={e => setForm({ ...form, caracteristiques: { ...form.caracteristiques, transmission: e.target.value } })} />
            <Input label="Puissance" value={form.caracteristiques.puissance} onChange={e => setForm({ ...form, caracteristiques: { ...form.caracteristiques, puissance: e.target.value } })} />
          </div>
          <Input label="Description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          <div>
            <label className="block text-sm font-medium text-[#9CA3AF] mb-1">Photos</label>
            <input type="file" accept="image/*" multiple onChange={e => setPhotoFiles(Array.from(e.target.files))}
              className="w-full text-sm text-[#9CA3AF] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:bg-[#1F2937] file:text-[#F9FAFB] file:cursor-pointer cursor-pointer" />
            {photoFiles.length > 0 && <p className="text-xs text-[#10B981] mt-1">{photoFiles.length} photo(s) sélectionnée(s)</p>}
          </div>
        </div>
      </Modal>
    </div>
  )
}
