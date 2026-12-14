import { describe, expect, it } from 'vitest';
import { ENGINE_API_VERSION } from '../../src/engine';

describe('tooling', () => {
  it('importa el motor desde los tests', () => {
    expect(ENGINE_API_VERSION).toBe(0);
  });
});
