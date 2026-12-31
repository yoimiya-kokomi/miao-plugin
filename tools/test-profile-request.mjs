import assert from 'node:assert/strict'
import http from 'node:http'
import test from 'node:test'
import { fetchShowcase } from '../models/serv/ShowcaseRequest.js'

test('展柜请求按 HTTP 和代理隧道状态判断是否回退', async t => {
  const server = http.createServer((req, res) => {
    if (req.url === '/slow') return
    if (req.url === '/invalid') return res.end('invalid')
    res.statusCode = Number(req.url.slice(1))
    res.end('{"list":[]}')
  })
  let proxyStatus
  server.on('connect', (req, socket) => {
    socket.end(`HTTP/1.1 ${proxyStatus} Error\r\n\r\n`)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  const url = `http://127.0.0.1:${server.address().port}`
  const request = (path, proxy = '', timeout = 2000) =>
    fetchShowcase({ url: `${url}/${path}` }, proxy, false, timeout)

  for (const status of [408, 502, 503, 504, 403, 407, 429]) {
    const retry = [408, 502, 503, 504].includes(status)
    proxyStatus = status
    const direct = await request(status)
    const proxied = await request(200, url)
    assert.equal(direct.retry, retry, `HTTP ${status}`)
    assert.equal(proxied.retry, retry, `CONNECT ${status}: ${proxied.code}`)
  }
  assert.deepEqual(await request(200), { data: { list: [] } })
  assert.equal((await request('invalid')).retry, false)
  assert.equal((await request('slow', '', 100)).reason, 'timeout')
})
