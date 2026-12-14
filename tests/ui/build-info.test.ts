import { describe, expect, it } from 'vitest';
import { buildInfo, commitUrl, shortCommit } from '../../src/ui/build-info';
import pkg from '../../package.json';

const SHA = '6491d1b0123456789abcdef0123456789abcdef0';

describe('buildInfo', () => {
  it('toma la versión de package.json', () => {
    expect(buildInfo(undefined).version).toBe(pkg.version);
  });

  it('acepta solo un SHA completo en hexadecimal', () => {
    expect(buildInfo(SHA).commit).toBe(SHA);
    expect(buildInfo(undefined).commit).toBeNull();
    expect(buildInfo('6491d1b').commit).toBeNull();
    expect(buildInfo(`${SHA}/../../evil`).commit).toBeNull();
    expect(buildInfo('javascript:alert(1)').commit).toBeNull();
  });

  it('arma la URL del commit y su forma corta', () => {
    expect(shortCommit(SHA)).toBe('6491d1b');
    expect(commitUrl(SHA)).toBe(`https://github.com/AlcidesLuquez/SolitarioAstral/commit/${SHA}`);
    expect(() => commitUrl('nope')).toThrow();
  });
});
