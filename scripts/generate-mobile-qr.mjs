import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import QRCode from 'qrcode'

const port = process.argv[2] || '4173'

function getLocalIp() {
  const interfaces = os.networkInterfaces()

  for (const key of Object.keys(interfaces)) {
    const values = interfaces[key] || []

    for (const item of values) {
      if (item.family === 'IPv4' && !item.internal) {
        return item.address
      }
    }
  }

  return '127.0.0.1'
}

const ip = getLocalIp()
const url = `http://${ip}:${port}`
const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 280 })
const desktopDir = path.join(os.homedir(), 'Desktop')
const outputPath = path.join(desktopDir, 'Obstetrix QR Code.html')
const pngPath = path.join(desktopDir, 'Obstetrix QR Code.png')

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Obstetrix QR Code</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f5f5f4; color: #1c1917; display:flex; min-height:100vh; align-items:center; justify-content:center; margin:0; }
    .wrap { background:#fff; border:1px solid #e7e5e4; border-radius:16px; padding:24px; text-align:center; width:min(92vw, 420px); }
    img { width:280px; height:280px; display:block; margin:0 auto 16px; }
    code { display:block; padding:12px; border-radius:12px; background:#f5f5f4; word-break:break-all; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Obstetrix no celular</h1>
    <img src="${dataUrl}" alt="QR Code do Obstetrix" />
    <p>Escaneie este QR code no celular, na mesma rede Wi-Fi do computador.</p>
    <code>${url}</code>
  </div>
</body>
</html>`

await QRCode.toFile(pngPath, url, { margin: 1, width: 280 })
await fs.writeFile(outputPath, html, 'utf8')
process.stdout.write(`${outputPath}\n${url}\n`)
