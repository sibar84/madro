import assert from 'node:assert/strict';
import { test } from 'node:test';

import { authParams, looksLikeEmail, passwordProblem } from './auth-rules.ts';

test('adgangskoden skal have mindst 8 tegn', () => {
  assert.match(passwordProblem('kort') ?? '', /mindst 8 tegn/);
  assert.equal(passwordProblem('otte-tegn'), null);
});

test('e-mail skal have @ og et domæne', () => {
  assert.equal(looksLikeEmail(' silas@example.dk '), true);
  assert.equal(looksLikeEmail('silas@'), false);
  assert.equal(looksLikeEmail('silas'), false);
});

test('Googles svar læses fra både query og fragment', () => {
  assert.deepEqual(authParams('madro://auth-callback#access_token=a&refresh_token=b&type=bearer'), {
    access_token: 'a',
    refresh_token: 'b',
    type: 'bearer',
  });
  assert.deepEqual(authParams('madro://auth-callback?code=xyz'), { code: 'xyz' });
  assert.equal(
    authParams('https://madro-vij0.netlify.app/app/?error=access_denied#error_description=Nej+tak').error_description,
    'Nej tak',
  );
  assert.deepEqual(authParams('https://madro-vij0.netlify.app/app/'), {});
});
