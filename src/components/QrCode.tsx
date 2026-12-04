import qrcode from 'qrcode-generator'

/**
 * QR Code de um endereço, desenhado no navegador (o link não é enviado a
 * ninguém). Preto no branco, com a margem de 4 módulos que a leitura pede.
 */
export function QrCode({ text, label }: { text: string; label: string }) {
  const code = qrcode(0, 'M')
  code.addData(text)
  code.make()
  const count = code.getModuleCount()
  let path = ''
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) if (code.isDark(row, col)) path += `M${col + 4} ${row + 4}h1v1h-1z`
  }
  return (
    <svg className="qr-code" viewBox={`0 0 ${count + 8} ${count + 8}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
