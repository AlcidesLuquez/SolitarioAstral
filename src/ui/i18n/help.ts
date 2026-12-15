/**
 * Reglas y consejos de cada juego, para el modo práctica. Texto plano (se inserta con
 * textContent). Las reglas tienen que coincidir con el motor: si cambia una regla, cambia acá.
 */
import type { Locale } from '../../design/labels';

export interface VariantHelp {
  readonly goal: string;
  readonly rules: readonly string[];
  readonly tips: readonly string[];
}

export interface HelpText {
  readonly title: string;
  readonly goalHeading: string;
  readonly rulesHeading: string;
  readonly tipsHeading: string;
  readonly controlsHeading: string;
  readonly controls: readonly string[];
  readonly gotIt: string;
  readonly variants: Readonly<
    Record<'klondike' | 'spider' | 'freecell' | 'yukon' | 'scorpion', VariantHelp>
  >;
}

const es: HelpText = {
  title: 'Cómo jugar',
  goalHeading: 'Objetivo',
  rulesHeading: 'Reglas',
  tipsHeading: 'Consejos',
  controlsHeading: 'Controles',
  controls: [
    'Tocá una carta y va sola al mejor lugar. También podés arrastrarla: se iluminan los lugares donde puede ir.',
    'Deshacer y Rehacer no tienen límite: en práctica, probar y volver atrás es la mejor forma de aprender.',
    'Pista muestra la jugada que haría el solver.',
    'Las manos de práctica están verificadas: siempre hay una forma de ganar.',
  ],
  gotIt: 'Entendido',
  variants: {
    klondike: {
      goal: 'Subir las 52 cartas a las 4 fundaciones (arriba a la derecha), una por palo, en orden del As al Rey.',
      rules: [
        'En las columnas, las cartas van en orden descendente y alternando colores: un 6 negro sobre un 7 rojo.',
        'Se puede mover un grupo ordenado entero de una columna a otra.',
        'En una columna vacía solo puede ir un Rey (solo o con su grupo).',
        'Cuando una carta boca abajo queda libre, se da vuelta.',
        'Tocá el mazo (arriba a la izquierda) para robar. Cuando se termina, tocalo para volver a usar el descarte, según la opción "Vueltas al mazo".',
        'La carta de arriba del descarte se puede jugar a una columna o a una fundación.',
      ],
      tips: [
        'Prioridad: dar vuelta las cartas tapadas, sobre todo en las columnas más largas.',
        'No vacíes una columna si no tenés un Rey para ponerle.',
        'Antes de robar, mirá si hay jugadas en la mesa.',
        'Una carta en la fundación también se puede bajar a una columna si la necesitás de apoyo.',
      ],
    },
    freecell: {
      goal: 'Subir las 52 cartas a las 4 fundaciones, una por palo, en orden del As al Rey. Todas las cartas están a la vista desde el principio.',
      rules: [
        'En las columnas, las cartas van en orden descendente y alternando colores.',
        'Las celdas libres (arriba a la izquierda) guardan una carta cualquiera cada una.',
        'En una columna vacía puede ir cualquier carta.',
        'Se mueve una carta por vez, pero el juego mueve grupos ordenados si alcanzan los lugares libres: (celdas libres + 1) × 2 por cada columna vacía.',
        'Las cartas que suben a la fundación no vuelven a la mesa.',
      ],
      tips: [
        'Casi todas las manos tienen solución: pensá antes de jugar.',
        'Las celdas son valiosas: no las llenes sin un plan para vaciarlas.',
        'Una columna vacía vale más que una celda: te deja mover grupos el doble de largos.',
        'Buscá dónde están los Ases y liberalos primero.',
      ],
    },
    spider: {
      goal: 'Armar 8 escaleras completas, del Rey al As y del mismo palo. Cada escalera completa se retira sola.',
      rules: [
        'Una carta puede ir sobre otra de un valor más alto, sin importar el palo: un 6 sobre cualquier 7.',
        'Solo se mueven en grupo las escaleras del mismo palo.',
        'En una columna vacía puede ir cualquier carta o grupo.',
        'Cuando una carta boca abajo queda libre, se da vuelta.',
        'Tocá el mazo para repartir una carta a cada columna. No se puede si hay columnas vacías (salvo con la opción "Repartir con columnas vacías").',
        'Las escaleras del mismo palo que quedan tapadas al repartir se ven en gris hasta que las destapes. Se puede apagar en Opciones → Vista.',
      ],
      tips: [
        'Siempre que puedas, apilá cartas del mismo palo: mezclar palos traba los grupos.',
        'Prioridad: dar vuelta las cartas tapadas y vaciar columnas.',
        'Antes de repartir, ordená todo lo posible: el reparto tapa cada columna.',
        'Para aprender, empezá con 1 palo.',
      ],
    },
    yukon: {
      goal: 'Subir las 52 cartas a las 4 fundaciones, una por palo, del As al Rey. No hay mazo: todo está en la mesa.',
      rules: [
        'Una carta va sobre otra de un valor más alto y de color contrario (o del mismo palo, con la opción "Por palo").',
        'Cualquier carta boca arriba se mueve junto con todas las que tiene encima, aunque no estén en orden.',
        'En una columna vacía solo puede ir un Rey (con lo que tenga encima).',
        'Cuando una carta boca abajo queda libre, se da vuelta.',
      ],
      tips: [
        'Prioridad: destapar las cartas boca abajo de las columnas largas.',
        'Mover grupos desordenados está permitido: usalo para llegar a la carta que necesitás.',
        'Guardá las columnas vacías para los Reyes que tapan más cartas.',
      ],
    },
    scorpion: {
      goal: 'Armar 4 escaleras completas del mismo palo, del Rey al As. Cada escalera completa sube sola.',
      rules: [
        'Una carta va sobre otra del mismo palo y un valor más alto: un 6 de corazones sobre el 7 de corazones.',
        'Cualquier carta boca arriba se mueve junto con todas las que tiene encima, aunque no estén en orden.',
        'En una columna vacía solo puede ir un Rey (o cualquier carta, con la opción).',
        'Las 3 cartas de reserva se reparten una vez, tocando el mazo, sobre las 3 primeras columnas.',
      ],
      tips: [
        'Destapá primero las 4 columnas de la izquierda, que tienen cartas boca abajo.',
        'No repartas la reserva demasiado pronto: tapa cartas que tal vez necesites.',
        'Un Rey en una columna vacía es la base de una escalera: elegí bien cuál.',
      ],
    },
  },
};

const ru: HelpText = {
  title: 'Как играть',
  goalHeading: 'Цель',
  rulesHeading: 'Правила',
  tipsHeading: 'Советы',
  controlsHeading: 'Управление',
  controls: [
    'Нажмите на карту — она сама перейдёт на лучшее место. Карту можно и перетащить: подсветятся места, куда её можно положить.',
    'Отмена и повтор ходов без ограничений: в тренировке пробовать и возвращаться — лучший способ научиться.',
    'Подсказка показывает ход, который сделал бы решатель.',
    'Тренировочные расклады проверены: у них всегда есть решение.',
    'Т — туз, В — валет, Д — дама, К — король.',
  ],
  gotIt: 'Понятно',
  variants: {
    klondike: {
      goal: 'Собрать все 52 карты в 4 дома (вверху справа), по одной на масть, от туза до короля.',
      rules: [
        'В столбцах карты кладутся по убыванию с чередованием цвета: чёрная 6 на красную 7.',
        'Упорядоченную группу можно переложить в другой столбец целиком.',
        'В пустой столбец можно положить только короля (одного или с его группой).',
        'Когда закрытая карта освобождается, она переворачивается.',
        'Нажмите на колоду (вверху слева), чтобы взять карту. Когда она кончится, нажмите ещё раз, чтобы снова использовать сброс — по настройке «Проходы по колоде».',
        'Верхнюю карту сброса можно сыграть в столбец или в дом.',
      ],
      tips: [
        'Главное — открывать закрытые карты, особенно в длинных столбцах.',
        'Не освобождайте столбец, если нет короля, которого туда положить.',
        'Прежде чем брать из колоды, поищите ходы на столе.',
        'Карту из дома можно вернуть в столбец, если она нужна как опора.',
      ],
    },
    freecell: {
      goal: 'Собрать все 52 карты в 4 дома, по одной на масть, от туза до короля. Все карты открыты с самого начала.',
      rules: [
        'В столбцах карты кладутся по убыванию с чередованием цвета.',
        'В свободные ячейки (вверху слева) можно положить по одной любой карте.',
        'В пустой столбец можно положить любую карту.',
        'Карты перекладываются по одной, но игра переносит упорядоченные группы, если хватает свободных мест: (свободные ячейки + 1) × 2 за каждый пустой столбец.',
        'Карты из домов на стол не возвращаются.',
      ],
      tips: [
        'Почти все расклады решаемы: думайте, прежде чем ходить.',
        'Ячейки ценны: не занимайте их без плана, как их освободить.',
        'Пустой столбец ценнее ячейки: он вдвое увеличивает переносимую группу.',
        'Найдите тузов и освободите их первыми.',
      ],
    },
    spider: {
      goal: 'Собрать 8 полных рядов от короля до туза одной масти. Полный ряд убирается сам.',
      rules: [
        'Карту можно положить на карту на единицу старше любой масти: 6 на любую 7.',
        'Группой переносятся только ряды одной масти.',
        'В пустой столбец можно положить любую карту или группу.',
        'Когда закрытая карта освобождается, она переворачивается.',
        'Нажмите на колоду, чтобы сдать по карте в каждый столбец. Нельзя, если есть пустые столбцы (кроме настройки «Сдавать при пустых столбцах»).',
        'Ряды одной масти, закрытые при сдаче, становятся серыми, пока вы их не освободите. Это можно отключить: Настройки → Вид.',
      ],
      tips: [
        'По возможности собирайте карты одной масти: смешанные масти мешают переносить группы.',
        'Главное — открывать закрытые карты и освобождать столбцы.',
        'Перед сдачей наведите порядок: сдача закрывает каждый столбец.',
        'Для начала играйте с 1 мастью.',
      ],
    },
    yukon: {
      goal: 'Собрать все 52 карты в 4 основания, по мастям, от туза до короля. Колоды нет: всё на столе.',
      rules: [
        'Карту кладут на карту на единицу старше другого цвета (или той же масти, с настройкой «По масти»).',
        'Любую открытую карту можно переложить вместе со всеми картами над ней, даже если они не по порядку.',
        'В пустой столбец можно положить только короля (вместе с картами над ним).',
        'Когда закрытая карта освобождается, она открывается.',
      ],
      tips: [
        'Главное — открывать закрытые карты в длинных столбцах.',
        'Перекладывать неупорядоченные группы можно: так проще добраться до нужной карты.',
        'Берегите пустые столбцы для королей, которые закрывают больше карт.',
      ],
    },
    scorpion: {
      goal: 'Собрать 4 полные последовательности одной масти, от короля до туза. Готовая последовательность уходит сама.',
      rules: [
        'Карту кладут на карту той же масти на единицу старше: шестёрку червей на семёрку червей.',
        'Любую открытую карту можно переложить вместе со всеми картами над ней, даже если они не по порядку.',
        'В пустой столбец можно положить только короля (или любую карту, с настройкой).',
        '3 карты запаса сдаются один раз, нажатием на колоду, на 3 первых столбца.',
      ],
      tips: [
        'Сначала открывайте 4 левых столбца, где есть закрытые карты.',
        'Не сдавайте запас слишком рано: он закрывает карты, которые могут понадобиться.',
        'Король в пустом столбце — основа последовательности: выбирайте его с умом.',
      ],
    },
  },
};

export const HELP: Readonly<Record<Locale, HelpText>> = { es, ru };

export function helpFor(locale: Locale, variant: string): VariantHelp | null {
  const variants = HELP[locale].variants;
  switch (variant) {
    case 'klondike':
    case 'spider':
    case 'freecell':
    case 'yukon':
    case 'scorpion':
      return variants[variant];
    default:
      return null;
  }
}
