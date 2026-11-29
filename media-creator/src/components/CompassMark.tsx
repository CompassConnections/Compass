// The Compass mark, drawn inline so the card can set its colours: the five main shapes of
// web/public/favicon.svg, copied as they are (2026-11-29). public/logo.svg is an older traced copy
// with a cream square baked in, which the video scenes still frame in a disc; this one has no
// background. If the logo changes, copy the paths again from favicon.svg.
import React from 'react'

const SHAPES: {part: 'ink' | 'paper' | 'red'; d: string}[] = [
  {
    part: 'ink',
    d: 'M255 81h2l9 42 1 5 1 2 1 8h2q32 5 56 24l7 3 6-3 2-2 2-1 2-1 5-4 2 2-1 1-4 7-1 2-2 2-1 2-1 6 5 7c12 15 24 37 23 58h3l11 2 2 1 6 1 33 8v3l-22 5-3 1-9 2h-3l-18 3v3c0 21-12 44-25 59l-3 4q1 4 3 8l1 2 6 9-1 2-12-7-2-1-4-3-9 6c-17 12-37 22-58 22v2l-5 24-1 4-4 17h-2l-8-33-1-5v-2l-1-7h-2q-32-3-59-25l-6-3-3 2-3 2-2 2-10 5 4-11 6-9-1-2c-15-17-28-42-28-65l-20-3-3-1-20-4h-2l-3-1h-2l-6-3q3-3 7-3l3-1 3-1 13-3 3-1 9-2h3l15-3v-2q5-36 29-64l-11-20q6 1 11 4c4 4 4 4 10 6l6-4c16-12 37-23 57-23l8-42 1-4 1-3v-4z',
  },
  {
    part: 'paper',
    d: 'M255 134h2v2l3 21 1 7 2 18 1 3 1 4 11-8q1-5-1-10l-3-20 20 4q18 7 33 20l1 1q29 25 33 62l-14-2-2-1-4-1-6-1-4-1h-4l-6-2-1 4-3 10 64 9q-4 4-9 3l-52 6-8 1-5 1h-2q-8 1-14 7l-2 1-1 2-4 3-1 1-4 4q-8 5-9 16v3l-6 34-5 27h-2v-2l-9-48-1-6-1-8-1-3c-1-7-1-7-5-12l-10-9-3-2-4-4q-4-4-11-3l-2-1-34-4h-2l-28-4h-7l-2-1-1-2 46-6 3-1h4l3-1h9l-1-3-2-3-2-4-1-5-3 1-28 6h-9q6-33 30-58l2-2c13-14 34-25 53-26h2q-1 12-3 23v8l5 4 5 3z',
  },
  {
    part: 'paper',
    d: 'm154 270 53 11 2 1 5 1 5 1v5l-2 3-1 3-2 3-4 6-2 3-2 5 24-14 8 35v4l4 22q-44-7-71-42-15-21-17-47M358 270v9l-1 3-1 2q-7 25-25 44l-2 2a95 95 0 0 1-37 24l-2 1q-9 4-20 4l4-22 1-3 7-34q5-1 9 3l15 9-4-8-2-3-3-7-2-3-2-3-1-4 3-1z',
  },
  {
    part: 'red',
    d: 'M242 196q9 6 13 16h2l1-2q6-12 17-16 10-3 19 1 11 6 15 18 2 17-8 29l-26 25-7 5-2 2-3 4-5 4q-6-1-11-6l-2-2-19-17c-11-10-22-20-23-35q-1-13 7-21 15-14 32-5',
  },
  {
    part: 'red',
    d: 'M255 81h2l9 42 1 5 1 2 1 8 3 1h-3l1 4 1 7 3 1h-2v2l3 10v4l1 3 1 3v8l-5 4-3 2-5 3-4-28-1-8-1-5v-2l-1-13h-2v2l-3 27v6l-4 21-5-3-3-2-5-4 1-8v-2l3-21h2v-4l1-3 1-4-3-1h3l8-42 1-4 1-3v-4z',
  },
]

export const CompassMark: React.FC<{
  size: number
  ink: string
  paper: string
  red: string
}> = ({size, ink, paper, red}) => {
  const fill = {ink, paper, red}
  return (
    // The viewBox is favicon.svg's: the mark fills it edge to edge.
    <svg width={size} height={size} viewBox="83 77 346 346" fill="none" aria-hidden>
      {SHAPES.map((shape, i) => (
        <path key={i} d={shape.d} fill={fill[shape.part]} />
      ))}
    </svg>
  )
}
