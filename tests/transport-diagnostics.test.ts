import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyTransportError } from './transport-diagnostics.mjs';

test('nested fetch failures retain distinct DNS, permission, family and TLS codes only', async () => {
  const failures = ['EACCES','ENETUNREACH','ETIMEDOUT','CERT_HAS_EXPIRED','EAI_AGAIN','EACCES']
    .map(code => Object.assign(new Error('sensitive diagnostic'),{code}));
  const transport = async () => { throw new TypeError('fetch failed',{cause:new AggregateError(failures)}); };
  await assert.rejects(transport, error => {
    assert.equal(classifyTransportError(error),'EACCES,ENETUNREACH,ETIMEDOUT,CERT_HAS_EXPIRED,EAI_AGAIN');
    return true;
  });
});

test('unknown errors are redacted, cyclic causes terminate and deadline names are recognized', () => {
  const error = {code:'private value',message:'private details',cause:{}};
  error.cause = error;
  assert.equal(classifyTransportError(error),'unclassified');
  assert.equal(classifyTransportError({cause:{cause:{name:'TimeoutError'}}}),'TimeoutError');
});
