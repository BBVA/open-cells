import { describe, expect, it } from 'vitest';
import { assignMerge } from '../src/utils.js';

describe('assignMerge', () => {
  it('merges resources without mutating the destination, preserving keys and replacing duplicates', () => {
    const english = { existing: 'existing', shared: 'old' };
    const destination = { en: english };

    const result = assignMerge(destination, { en: { shared: 'new' }, es: { greeting: 'Hola' } });

    expect(result).not.toBe(destination);
    expect(result).toEqual({
      en: { existing: 'existing', shared: 'new' },
      es: { greeting: 'Hola' },
    });
    expect(Object.getPrototypeOf(result)).toBe(null);
    expect(Object.getPrototypeOf(result.en)).toBe(null);
    expect(Object.getPrototypeOf(result.es)).toBe(null);
    expect(result.en).not.toBe(english);
    expect(destination).toEqual({ en: { existing: 'existing', shared: 'old' } });
    expect(destination.en).toBe(english);
  });

  it('leaves the destination unchanged when the source is missing', () => {
    const destination = { en: { greeting: 'Hello' } };

    for (const source of [undefined, null]) {
      const result = assignMerge(destination, source);

      expect(result).not.toBe(destination);
      expect(result).toEqual(destination);
      expect(Object.getPrototypeOf(result)).toBe(null);
    }
  });

  it.each(['__proto__', 'constructor', 'prototype'])('ignores the outer key %s', key => {
    const destination = {};
    const prototypeDescriptors = Object.getOwnPropertyDescriptors(Object.prototype);
    const source = JSON.parse(`{"${key}":{"polluted":"yes"},"en":{"greeting":"Hello"}}`);

    const result = assignMerge(destination, source);

    expect(Object.getOwnPropertyDescriptors(Object.prototype)).toEqual(prototypeDescriptors);
    expect(Object.getPrototypeOf(destination)).toBe(Object.prototype);
    expect(Object.getPrototypeOf(result)).toBe(null);
    expect(Object.hasOwn(result, key)).toBe(false);
    expect(result.en).toEqual({ greeting: 'Hello' });
    expect(destination).toEqual({});
  });

  it.each(['__proto__', 'constructor', 'prototype'])('ignores the nested key %s', key => {
    const destination = { en: {} };
    const source = JSON.parse(`{"en":{"${key}":{"polluted":"yes"},"greeting":"Hello"}}`);

    const result = assignMerge(destination, source);

    expect(Object.getPrototypeOf(result.en)).toBe(null);
    expect(Object.hasOwn(result.en, key)).toBe(false);
    expect(result.en).toEqual({ greeting: 'Hello' });
    expect(destination.en).toEqual({});
  });

  it('does not merge into inherited resource objects', () => {
    const inherited = { en: { greeting: 'Hello' } };
    const destination = Object.create(inherited);

    const result = assignMerge(destination, { en: { greeting: 'Hi' }, toString: { greeting: 'Hello' } });

    expect(inherited.en).toEqual({ greeting: 'Hello' });
    expect(result.en).toEqual({ greeting: 'Hi' });
    expect(Object.hasOwn(destination, 'en')).toBe(false);
    expect(result.toString).toEqual({ greeting: 'Hello' });
  });

  it('does not mutate Object.prototype when it is an existing resource target', () => {
    const prototypeDescriptors = Object.getOwnPropertyDescriptors(Object.prototype);
    const destination = { en: Object.prototype };

    const result = assignMerge(destination, { en: { greeting: 'Hello' } });

    expect(Object.getOwnPropertyDescriptors(Object.prototype)).toEqual(prototypeDescriptors);
    expect(Object.getPrototypeOf(result.en)).toBe(null);
    expect(result.en.greeting).toBe('Hello');
    expect(destination.en).toBe(Object.prototype);
  });

  it('merges frozen resources without modifying them', () => {
    const destination = Object.freeze({ en: Object.freeze({ greeting: 'Hello' }) });

    const result = assignMerge(destination, { en: { greeting: 'Hi' } });

    expect(result.en).toEqual({ greeting: 'Hi' });
    expect(destination.en).toEqual({ greeting: 'Hello' });
  });

  it.each([null, undefined, false, 42, 'text'])('replaces a non-object resource target %s', currentTarget => {
    const result = assignMerge({ en: currentTarget }, { en: { greeting: 'Hello' } });

    expect(Object.getPrototypeOf(result.en)).toBe(null);
    expect(result.en).toEqual({ greeting: 'Hello' });
  });

  it('creates a prototype-less result when the destination is missing', () => {
    const result = assignMerge(undefined, { en: { greeting: 'Hello' } });

    expect(Object.getPrototypeOf(result)).toBe(null);
    expect(Object.getPrototypeOf(result.en)).toBe(null);
    expect(result.en).toEqual({ greeting: 'Hello' });
  });
});