import { useMemo, useState } from 'react'
import EmojiPicker from 'emoji-picker-react'
import qrcode from 'qrcode-generator'
import './App.css'

function buildEmojiMask(emoji, moduleCount) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const size = 512
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null

  ctx.clearRect(0, 0, size, size)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font =
    '430px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
  ctx.fillText(emoji, size / 2, size / 2 + 18)

  const img = ctx.getImageData(0, 0, size, size).data
  const points = new Set()
  let filled = 0

  const sampleAlpha = (mx, my) => {
    const px = Math.max(0, Math.min(size - 1, Math.floor((mx / moduleCount) * size)))
    const py = Math.max(0, Math.min(size - 1, Math.floor((my / moduleCount) * size)))
    return img[(py * size + px) * 4 + 3]
  }

  for (let y = 0; y < moduleCount; y += 1) {
    for (let x = 0; x < moduleCount; x += 1) {
      // Multi-sample each QR cell to keep a cleaner emoji silhouette.
      const center = sampleAlpha(x + 0.5, y + 0.5)
      const up = sampleAlpha(x + 0.5, y + 0.2)
      const down = sampleAlpha(x + 0.5, y + 0.8)
      const left = sampleAlpha(x + 0.2, y + 0.5)
      const right = sampleAlpha(x + 0.8, y + 0.5)
      const alpha = Math.max(center, up, down, left, right)
      if (alpha > 20) {
        points.add(`${x}-${y}`)
        filled += 1
      }
    }
  }

  // If emoji couldn't be sampled well, fallback to plain square QR.
  if (filled < moduleCount * moduleCount * 0.08) return null
  return points
}

function createQrCode(value) {
  const attempts = [
    [12, 'H'],
    [10, 'H'],
    [8, 'H'],
    [0, 'H'],
    [0, 'M'],
  ]

  for (const [version, ecLevel] of attempts) {
    try {
      const qrCode = qrcode(version, ecLevel)
      qrCode.addData(value)
      qrCode.make()
      return qrCode
    } catch {
      // Try smaller QR versions if data overflows.
    }
  }

  const fallback = qrcode(0, 'M')
  fallback.addData(value)
  fallback.make()
  return fallback
}

function ShapedQr({ value, emoji, size = 280 }) {
  const qr = useMemo(() => {
    return createQrCode(value)
  }, [value])

  const count = qr.getModuleCount()
  const emojiMask = useMemo(() => buildEmojiMask(emoji, count), [emoji, count])
  const cellSize = size / count
  const cells = []

  for (let y = 0; y < count; y += 1) {
    for (let x = 0; x < count; x += 1) {
      const inEmoji = emojiMask ? emojiMask.has(`${x}-${y}`) : true
      if (!inEmoji) continue
      cells.push(
        <rect
          key={`${x}-${y}`}
          x={x * cellSize}
          y={y * cellSize}
          width={cellSize}
          height={cellSize}
          fill={qr.isDark(y, x) ? '#111111' : '#ffffff'}
        />,
      )
    }
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
      <rect x="0" y="0" width={size} height={size} rx="12" ry="12" fill="#ffffff" />
      {cells}
    </svg>
  )
}

function App() {
  const [selectedEmoji, setSelectedEmoji] = useState('❤️')
  const [qrData, setQrData] = useState('https://example.com')

  return (
    <main className="app">
      <h1>Emoji Picker Shaped QR</h1>
      <p className="subtitle">
        Pick any emoji. QR outline is generated from the selected emoji shape.
      </p>

      <div className="controls">
        <label htmlFor="qr-data" className="input-label">
          QR text / URL
        </label>
        <input
          id="qr-data"
          className="data-input"
          type="text"
          value={qrData}
          onChange={(event) => setQrData(event.target.value)}
          placeholder="Enter text or URL for QR"
        />
      </div>

      <div className="picker-wrap">
        <EmojiPicker
          onEmojiClick={(emojiData) => setSelectedEmoji(emojiData.emoji)}
          width={320}
          height={380}
          lazyLoadEmojis
        />
      </div>

      <div className="qr-card">
        <ShapedQr value={qrData || ' '} emoji={selectedEmoji} />
        <p>
          Selected emoji: {selectedEmoji}
        </p>
      </div>
    </main>
  )
}

export default App
