/**
 * Punto de entrada público del motor.
 *
 * El motor es puro: no toca el DOM, no usa timers, ni `Math.random`, ni la hora.
 * No contiene textos para el usuario: devuelve códigos que la UI traduce (es / ru).
 */
export * from './core';
export * from './variants';
export * from './solver';
