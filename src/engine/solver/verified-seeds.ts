/**
 * Semillas de Spider de 2 palos verificadas como ganables offline (el solver tarda demasiado
 * para hacerlo en el momento). Se regeneran con la herramienta
 * `tests/tools/find-winnable-seeds.test.ts`. Válidas con `allowDealWithEmpty: false`; con
 * `true` las reglas son más permisivas, así que también son ganables.
 */
// 12 de 80 semillas probadas con 150.000 nodos cada una (diciembre 2026).
export const VERIFIED_SPIDER_2_SUITS: readonly string[] = [
  'BR10401A24',
  'BR10W01A24',
  'BR10Y01A24',
  'BR11G01A24',
  'BR11P01A24',
  'BR12201A24',
  'BR12E01A24',
  'BR12P01A24',
  'BR13C01A24',
  'BR14E01A24',
  'BR14G01A24',
  'BR14P01A24',
];
