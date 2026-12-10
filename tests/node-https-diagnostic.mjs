import dns from 'node:dns';
import https from 'node:https';
import net from 'node:net';
import { classifyTransportError } from './transport-diagnostics.mjs';

const host = 'generativelanguage.googleapis.com';
const deadlineMs = 15000;
const proxyKeys = ['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','NO_PROXY','NODE_USE_ENV_PROXY'];
const flags = Object.fromEntries([...proxyKeys,'NODE_EXTRA_CA_CERTS','SSL_CERT_FILE','SSL_CERT_DIR','NODE_OPTIONS']
  .map(key => [key,Boolean(process.env[key])]));
const tlsDisabled = process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0';
console.log(JSON.stringify({node:process.version,undici:process.versions.undici,dnsOrder:dns.getDefaultResultOrder(),
  autoFamily:net.getDefaultAutoSelectFamily(),familyAttemptMs:net.getDefaultAutoSelectFamilyAttemptTimeout(),
  deadlineMs,environmentPresent:flags,tlsDisabled}));
if (tlsDisabled) throw new Error('Stopped because certificate validation is disabled in this process.');

async function probe(name, action) {
  const start = performance.now();
  try {
    console.log(JSON.stringify({name,...await action(),ms:Math.round(performance.now()-start)}));
  } catch (error) {
    console.log(JSON.stringify({name,error:classifyTransportError(error),ms:Math.round(performance.now()-start)}));
  }
}

await probe('node.lookup', async () => {
  const addresses = await dns.promises.lookup(host,{all:true});
  return {families:addresses.map(a=>a.family)};
});
await probe('node.fetch.HEAD', async () => {
  const res = await fetch('https://'+host+'/',{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(deadlineMs)});
  return {http:res.status};
});

// Family-specific core HTTPS agents connect directly. Respect configured proxy routing.
if (['HTTP_PROXY','HTTPS_PROXY','ALL_PROXY'].some(key=>flags[key])) {
  console.log('Family-specific direct probes skipped because proxy settings are present.');
} else {
  for (const family of [4,6]) {
    await probe('node.https.IPv'+family+'.HEAD', () => new Promise((resolve,reject) => {
      const request = https.request({hostname:host,method:'HEAD',path:'/',family,agent:false,
        servername:host,rejectUnauthorized:true,signal:AbortSignal.timeout(deadlineMs)}, response => {
        const socket = response.socket;
        resolve({http:response.statusCode,family:socket.remoteFamily,tlsAuthorized:socket.authorized,protocol:socket.getProtocol()});
        response.resume();
      });
      request.on('error',reject);
      request.end();
    }));
  }
}
