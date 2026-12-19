import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ApiError,
  getSession,
  logout,
  saveProfile,
  saveWebsite,
} from './api.ts';

test('session errors expose the server message and status', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: 'Sign in required' }), {
      status: 401,
    });
  try {
    await assert.rejects(
      getSession(),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 401 &&
        error.message === 'Sign in required',
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('successful logout notifies the active session, but a failed logout does not', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const target = new EventTarget();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: target,
  });
  let ended = 0;
  target.addEventListener('creators:session-ended', () => ended++);
  try {
    globalThis.fetch = async () => new Response(null, { status: 204 });
    await logout();
    assert.equal(ended, 1);
    globalThis.fetch = async () => new Response(null, { status: 500 });
    await assert.rejects(logout());
    assert.equal(ended, 1);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow)
      Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('profile metadata is saved before uploading the actual photo', async () => {
  const original = globalThis.fetch;
  const calls: Array<{ url: string; options?: RequestInit }> = [];
  const profile = {
    userId: 'user',
    firstName: 'Ada',
    lastName: 'Lovelace',
    username: 'ada',
    photoUrl: '/api/profile/photo',
    completed: true,
  };
  globalThis.fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(JSON.stringify({ profile }), { status: 200 });
  };
  try {
    const photo = new Blob(['photo'], { type: 'image/png' });
    const result = await saveProfile({
      firstName: 'Ada',
      lastName: 'Lovelace',
      username: 'ada',
      photo,
    });
    assert.deepEqual(
      calls.map((call) => [call.url, call.options?.method]),
      [
        ['/api/profile', 'PUT'],
        ['/api/profile/photo', 'POST'],
      ],
    );
    assert.deepEqual(JSON.parse(String(calls[0].options?.body)), {
      firstName: 'Ada',
      lastName: 'Lovelace',
      username: 'ada',
    });
    const uploaded = (calls[1].options?.body as FormData).get('photo');
    assert.ok(uploaded instanceof Blob);
    assert.equal(await uploaded.text(), 'photo');
    assert.match(result.photoUrl!, /^\/api\/profile\/photo\?v=/);
  } finally {
    globalThis.fetch = original;
  }
});

test('website settings are persisted with the server response', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/website');
    assert.equal(options?.method, 'PUT');
    assert.deepEqual(JSON.parse(String(options?.body)), {
      color: 'orange',
      font: 'figtree',
    });
    return new Response(
      JSON.stringify({ website: { color: 'orange', font: 'figtree' } }),
    );
  };
  try {
    assert.deepEqual(await saveWebsite({ color: 'orange', font: 'figtree' }), {
      color: 'orange',
      font: 'figtree',
    });
  } finally {
    globalThis.fetch = original;
  }
});
