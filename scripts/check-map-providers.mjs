import assert from 'node:assert/strict';

const origin = 'https://neogoku.github.io';
const androidOrigin = 'http://localhost';
const userAgent = 'NewAgeMMO provider smoke (https://github.com/NeoGoku/NewAgeMMO)';
const checks = [
  ['OpenFreeMap', 'https://tiles.openfreemap.org/planet', async response => {
    const data = await response.json();
    assert.ok(data.tiles?.length && data.vector_layers?.length);
  }, true],
  ['OpenStreetMap', 'https://tile.openstreetmap.org/15/17342/10779.png', async response => {
    const image = Buffer.from(await response.arrayBuffer());
    assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }, true],
  ...[origin, androidOrigin].map(imageryOrigin => ['Sentinel-2 ' + imageryOrigin, 'https://tiles.maps.eox.at/wms?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless-2024_3857&styles=&format=image/jpeg&srs=EPSG:3857&width=256&height=256&bbox=1171000,6847500,1172000,6848500', async response => {
    const image = Buffer.from(await response.arrayBuffer());
    assert.equal(image.subarray(0, 3).toString('hex'), 'ffd8ff');
  }, true, undefined, imageryOrigin]),
  ['OSRM', 'https://routing.openstreetmap.de/routed-car/route/v1/driving/10.52735,52.26954;10.53768,52.26028?overview=full&geometries=geojson&steps=false', async response => {
    const data = await response.json();
    assert.equal(data.code, 'Ok');
    assert.ok(data.routes[0].distance > 500 && data.routes[0].geometry.coordinates.length > 3);
  }, false],
  ...['ovp.dresel.systems', 'overpass.private.coffee'].map(host => [
    'Overpass ' + host, 'https://' + host + '/api/interpreter?' + new URLSearchParams({
      data: '[out:json][timeout:6];way["building"](52.267,10.526,52.268,10.528);out ids 1;',
    }), async response => {
      const data = await response.json();
      assert.ok(data.elements.some(element => element.type === 'way'));
    }, false,
  ]),
];

const results = await Promise.allSettled(checks.map(async ([name, url, validate, cors, options, requestOrigin = origin]) => {
  const response = await fetch(url, { ...options, headers: { origin: requestOrigin, 'user-agent': userAgent }, signal: AbortSignal.timeout(25000) });
  assert.ok(response.ok, 'HTTP ' + response.status);
  if (cors) assert.ok(['*', requestOrigin].includes(response.headers.get('access-control-allow-origin')), 'CORS');
  await validate(response);
  console.log(process.env.GITHUB_ACTIONS ? '::notice title=' + name + '::OK' : name + ' OK');
}));

for (const [index, result] of results.entries()) {
  if (result.status === 'fulfilled') continue;
  const name = checks[index][0];
  const reason = result.reason.message + (result.reason.cause?.code ? ' (' + result.reason.cause.code + ')' : '');
  console.error(process.env.GITHUB_ACTIONS ? '::error title=' + name + '::' + reason : name + ': ' + reason);
  process.exitCode = 1;
}
