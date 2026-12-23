export const PINK = '#ff8fb0', MINT_GLOW = '#7fe0c3'
export const NEON_FONT = '128px "Lilita One"'

/** Neon letters in one colour, with a tube around them in another. Made for 1280 by 280 pixels. */
export const neon = (colour: string, words = 'Robot Diner') => (pen: CanvasRenderingContext2D) => {
  const frame = colour === MINT_GLOW ? PINK : MINT_GLOW
  pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'
  pen.strokeStyle = frame; pen.shadowColor = frame; pen.shadowBlur = 22; pen.lineWidth = 7
  pen.beginPath(); pen.roundRect(38, 34, 1204, 212, 46); pen.stroke()
  pen.font = '128px "Lilita One", "Nunito Variable", system-ui, sans-serif'
  pen.fillStyle = colour; pen.shadowColor = colour; pen.shadowBlur = 38
  for (let i = 0; i < 3; i++) pen.fillText(words, 640, 146)
  pen.shadowBlur = 0; pen.fillStyle = 'rgb(255 255 255 / .42)'; pen.fillText(words, 640, 146)
}
