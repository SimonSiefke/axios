import { describe, it, expect } from 'vitest';
import v8 from 'v8';
import vm from 'vm';
import axios from '../../../index.js';
import { getFetch } from '../../../lib/adapters/fetch.js';

const getGC = () => {
  v8.setFlagsFromString('--expose-gc');
  try {
    return vm.runInNewContext('gc');
  } finally {
    v8.setFlagsFromString('--no-expose-gc');
  }
};

describe('fetch adapter cache', () => {
  it('reuses the adapter for the same environment', () => {
    const fetch = async () => new Response('ok');
    const env = { fetch, Request: null, Response: null };

    expect(getFetch({ env })).toBe(getFetch({ env: { ...env } }));
    expect(getFetch({ env })).not.toBe(getFetch({ env: { ...env, fetch: async () => {} } }));
    expect(getFetch()).toBe(getFetch({}));
  });

  it('does not keep a custom fetch in memory', async () => {
    const gc = getGC();
    const request = async () => {
      const fetch = async () => new Response('ok');
      const { data } = await axios.get('http://localhost/', {
        adapter: 'fetch',
        env: { fetch, Request: null, Response: null },
      });
      expect(data).toBe('ok');
      return new WeakRef(fetch);
    };
    const ref = await request();

    await expect
      .poll(() => {
        gc();
        // Don't return the function itself, because poll() keeps the last value.
        return ref.deref() === undefined;
      })
      .toBe(true);
  });
});
