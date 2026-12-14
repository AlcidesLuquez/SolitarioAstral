/**
 * Nombres y descripciones de logros y constelaciones, en español y ruso. Un test verifica que
 * cada logro del catálogo tenga texto en los dos idiomas.
 */
import type { ConstellationId } from '../../pwa/achievements';
import type { Locale } from '../../design/labels';

export interface AchievementText {
  readonly name: string;
  /** Cómo se consigue. */
  readonly desc: string;
}

export interface AchievementTexts {
  readonly constellations: Readonly<Record<ConstellationId, string>>;
  readonly achievements: Readonly<Record<string, AchievementText>>;
}

export const ACHIEVEMENT_TEXT: Readonly<Record<Locale, AchievementTexts>> = {
  es: {
    constellations: {
      heart: 'El Corazón de Diana',
      seed: 'La Semilla',
      root: 'La Raíz',
      branch: 'La Rama',
      moon: 'La Luna',
      owl: 'El Búho',
    },
    achievements: {
      'heart-hello': { name: 'Primera carta', desc: 'Jugar la primera partida.' },
      'first-win': { name: 'Primera victoria', desc: 'Ganar una partida.' },
      'heart-games-5': { name: 'Cinco partidas', desc: 'Jugar 5 partidas.' },
      'heart-wins-3': { name: 'Tres victorias', desc: 'Ganar 3 partidas.' },
      'heart-time-15': { name: 'Un rato juntos', desc: 'Jugar 15 minutos en total.' },
      'heart-undo': { name: 'Volver a intentar', desc: 'Deshacer una jugada.' },
      'heart-hint': { name: 'Una ayudita', desc: 'Pedir una pista.' },
      'heart-two-games': { name: 'Dos caminos', desc: 'Jugar dos juegos distintos.' },
      'first-klondike': { name: 'Klondike', desc: 'Ganar una partida de Klondike.' },
      'first-spider': { name: 'Spider', desc: 'Ganar una partida de Spider.' },
      'first-freecell': { name: 'FreeCell', desc: 'Ganar una partida de FreeCell.' },
      'first-yukon': { name: 'Yukon', desc: 'Ganar una partida de Yukon.' },
      'first-scorpion': { name: 'Scorpion', desc: 'Ganar una partida de Scorpion.' },
      'first-practice': { name: 'Aprendiz', desc: 'Ganar una mano del modo práctica.' },
      'wins-10': { name: 'Diez hojas', desc: 'Ganar 10 partidas.' },
      'wins-50': { name: 'Cincuenta hojas', desc: 'Ganar 50 partidas.' },
      'wins-100': { name: 'Árbol de cien hojas', desc: 'Ganar 100 partidas.' },
      'streak-3': { name: 'Tres en fila', desc: 'Ganar 3 partidas seguidas del mismo juego.' },
      'streak-7': { name: 'Siete en fila', desc: 'Ganar 7 partidas seguidas del mismo juego.' },
      'time-1h': { name: 'Una hora bajo las estrellas', desc: 'Jugar una hora en total.' },
      'time-10h': { name: 'Diez noches', desc: 'Jugar diez horas en total.' },
      'no-undo': { name: 'Sin mirar atrás', desc: 'Ganar sin deshacer ninguna jugada.' },
      'no-hint': { name: 'Por intuición', desc: 'Ganar sin pedir pistas.' },
      'klondike-draw3': { name: 'De a tres', desc: 'Ganar Klondike robando de a 3.' },
      'klondike-swift': { name: 'Viento veloz', desc: 'Ganar Klondike en menos de 3 minutos.' },
      'spider-2': { name: 'Dos hilos', desc: 'Ganar Spider de 2 palos.' },
      'spider-4': { name: 'Telaraña completa', desc: 'Ganar Spider de 4 palos.' },
      'freecell-frugal': { name: 'Pocos pasos', desc: 'Ganar FreeCell en 90 movimientos o menos.' },
      'freecell-0': { name: 'Sin refugio', desc: 'Ganar FreeCell sin celdas libres.' },
      'daily-first': { name: 'Primera luna', desc: 'Jugar una mano del día.' },
      'daily-streak-7': {
        name: 'Una semana de lunas',
        desc: 'Jugar la mano del día 7 días seguidos.',
      },
      'daily-streak-30': {
        name: 'Un ciclo completo',
        desc: 'Jugar la mano del día 30 días seguidos.',
      },
      'daily-full-moon': { name: 'Luna llena', desc: 'Ganar la mano especial de luna llena.' },
      'daily-new-moon': { name: 'Luna nueva', desc: 'Ganar la mano especial de luna nueva.' },
      'practice-all': {
        name: 'Tres caminos',
        desc: 'Ganar una mano de práctica de cada juego.',
      },
      pure: { name: 'Agua clara', desc: 'Ganar una mano normal sin deshacer ni pistas.' },
      patience: { name: 'Paciencia de raíz', desc: 'Ganar después de deshacer 20 veces o más.' },
      marathon: { name: 'Noche larga', desc: 'Ganar una partida de más de 30 minutos.' },
      'three-in-a-day': { name: 'Trébol de un día', desc: 'Ganar los tres juegos el mismo día.' },
    },
  },
  ru: {
    constellations: {
      heart: 'Сердце Дианы',
      seed: 'Семя',
      root: 'Корень',
      branch: 'Ветвь',
      moon: 'Луна',
      owl: 'Сова',
    },
    achievements: {
      'heart-hello': { name: 'Первая карта', desc: 'Сыграть первую партию.' },
      'first-win': { name: 'Первая победа', desc: 'Выиграть партию.' },
      'heart-games-5': { name: 'Пять партий', desc: 'Сыграть 5 партий.' },
      'heart-wins-3': { name: 'Три победы', desc: 'Выиграть 3 партии.' },
      'heart-time-15': { name: 'Немного вместе', desc: 'Сыграть в сумме 15 минут.' },
      'heart-undo': { name: 'Ещё попытка', desc: 'Отменить ход.' },
      'heart-hint': { name: 'Маленькая помощь', desc: 'Попросить подсказку.' },
      'heart-two-games': { name: 'Две дороги', desc: 'Сыграть в две разные игры.' },
      'first-klondike': { name: 'Косынка', desc: 'Выиграть партию в «Косынку».' },
      'first-spider': { name: 'Паук', desc: 'Выиграть партию в «Паука».' },
      'first-freecell': { name: 'Свободная ячейка', desc: 'Выиграть партию в «Свободную ячейку».' },
      'first-yukon': { name: 'Юкон', desc: 'Выиграть партию в «Юкон».' },
      'first-scorpion': { name: 'Скорпион', desc: 'Выиграть партию в «Скорпиона».' },
      'first-practice': { name: 'Ученик', desc: 'Выиграть тренировочный расклад.' },
      'wins-10': { name: 'Десять листьев', desc: 'Выиграть 10 партий.' },
      'wins-50': { name: 'Пятьдесят листьев', desc: 'Выиграть 50 партий.' },
      'wins-100': { name: 'Дерево в сто листьев', desc: 'Выиграть 100 партий.' },
      'streak-3': { name: 'Три подряд', desc: 'Выиграть 3 партии подряд в одной игре.' },
      'streak-7': { name: 'Семь подряд', desc: 'Выиграть 7 партий подряд в одной игре.' },
      'time-1h': { name: 'Час под звёздами', desc: 'Сыграть в сумме один час.' },
      'time-10h': { name: 'Десять ночей', desc: 'Сыграть в сумме десять часов.' },
      'no-undo': { name: 'Не оглядываясь', desc: 'Выиграть, не отменив ни одного хода.' },
      'no-hint': { name: 'По наитию', desc: 'Выиграть без подсказок.' },
      'klondike-draw3': { name: 'По три', desc: 'Выиграть «Косынку», сдавая по 3 карты.' },
      'klondike-swift': {
        name: 'Быстрый ветер',
        desc: 'Выиграть «Косынку» меньше чем за 3 минуты.',
      },
      'spider-2': { name: 'Две нити', desc: 'Выиграть «Паука» с 2 мастями.' },
      'spider-4': { name: 'Вся паутина', desc: 'Выиграть «Паука» с 4 мастями.' },
      'freecell-frugal': {
        name: 'Мало шагов',
        desc: 'Выиграть «Свободную ячейку» за 90 ходов или меньше.',
      },
      'freecell-0': {
        name: 'Без укрытия',
        desc: 'Выиграть «Свободную ячейку» без свободных ячеек.',
      },
      'daily-first': { name: 'Первая луна', desc: 'Сыграть расклад дня.' },
      'daily-streak-7': { name: 'Неделя лун', desc: 'Играть расклад дня 7 дней подряд.' },
      'daily-streak-30': { name: 'Полный цикл', desc: 'Играть расклад дня 30 дней подряд.' },
      'daily-full-moon': { name: 'Полнолуние', desc: 'Выиграть особый расклад полнолуния.' },
      'daily-new-moon': { name: 'Новолуние', desc: 'Выиграть особый расклад новолуния.' },
      'practice-all': {
        name: 'Три тропы',
        desc: 'Выиграть тренировочный расклад в каждой игре.',
      },
      pure: { name: 'Чистая вода', desc: 'Выиграть обычный расклад без отмен и подсказок.' },
      patience: { name: 'Терпение корней', desc: 'Выиграть, отменив 20 ходов или больше.' },
      marathon: { name: 'Долгая ночь', desc: 'Выиграть партию длиной больше 30 минут.' },
      'three-in-a-day': { name: 'Трилистник дня', desc: 'Выиграть все три игры за один день.' },
    },
  },
};

export function achievementText(locale: Locale, id: string): AchievementText {
  return ACHIEVEMENT_TEXT[locale].achievements[id] ?? { name: id, desc: '' };
}
