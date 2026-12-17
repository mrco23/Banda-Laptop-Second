import { useEffect, useRef, useState } from 'react'

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

function Digit({ digit, delay }) {
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(digit))
    return () => cancelAnimationFrame(frame)
  }, [digit])

  return (
    <span className="rolling-digit">
      <span
        className="rolling-digit-strip"
        style={{ transform: `translateY(${-shown * 10}%)`, transitionDelay: `${delay}ms` }}
      >
        {DIGITS.map((d) => <span key={d}>{d}</span>)}
      </span>
    </span>
  )
}

export default function RollingNumber({ value, className = '', startDelay = 0 }) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true)
        observer.disconnect()
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const digits = String(Math.max(0, Math.floor(value))).split('').map(Number)

  return (
    <span ref={ref} className={`rolling-number ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="rolling-number-digits">
        {digits.map((digit, i) => {
          const fromRight = digits.length - 1 - i
          return <Digit key={fromRight} digit={inView ? digit : 0} delay={startDelay + i * 70} />
        })}
      </span>
    </span>
  )
}
