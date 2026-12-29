import { useState } from 'react'
import { HingeMark } from '../illustrations/HingeMark.tsx'

let shown = false

export function Preloader() {
  const [visible, setVisible] = useState(() => !shown)
  if (!visible) return null
  return (
    <div
      className="preloader no-print"
      aria-hidden="true"
      onAnimationEnd={(e) => {
        if (e.target !== e.currentTarget) return
        shown = true
        setVisible(false)
      }}
    >
      <div className="preloader-mark">
        <HingeMark size={72} />
      </div>
      <span className="preloader-bar" />
    </div>
  )
}
