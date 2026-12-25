/**
 * Small drawings of the things a lesson talks about. A step called "query the
 * database" shows a database, so a diagram looks like its subject instead of a
 * row of boxes. Words are matched here, so the tutor writes nothing extra.
 *
 * Every drawing sits on a 24 × 24 grid: `soft body | lines | solid parts`.
 * Two shorthands keep the data small: `Ox y r` is a circle, `Rx y w h r` a
 * rounded rectangle.
 */
const SHAPES = {
  // people and body
  user: 'O12 7.2 4M4 21c.5-4.6 3.6-7 8-7s7.5 2.4 8 7Z',
  users: 'O9 7.4 3.5M2.4 20.2c.5-4 2.9-6.2 6.6-6.2s6.1 2.2 6.6 6.2Z|M15.8 4.2a3.4 3.4 0 0 1 0 6.5M17.6 14.4c2.3.7 3.7 2.6 4 5.8',
  board: 'R2.5 3.5 19 11.5 1.5|M6.5 7.5h7M6.5 11h4.5M12 15v2.5M7.5 21l4.5-3.5 4.5 3.5',
  robot: 'R3 8 18 11.5 2.4|M12 8V5M9 16h6|O12 4 1.4O8.6 12.2 1.3O15.4 12.2 1.3',
  brain: 'M12 5.2C10.8 3 7.6 3 7 5.4 4.4 5.6 3.4 8.4 4.8 10.2 3 11.8 3.4 15 5.8 15.8 6.2 18.6 9.6 20 12 18.4 14.4 20 17.8 18.6 18.2 15.8 20.6 15 21 11.8 19.2 10.2 20.6 8.4 19.6 5.6 17 5.4 16.4 3 13.2 3 12 5.2Z|M12 5.2v13.2M8.4 9.2c1.4 0 2 .8 2 2M15.6 9.2c-1.4 0-2 .8-2 2M7.6 14.4c1-.8 2.2-.6 2.8.2M16.4 14.4c-1-.8-2.2-.6-2.8.2',
  eye: 'M1.8 12C4.4 7.4 8 5.2 12 5.2S19.6 7.4 22.2 12C19.6 16.6 16 18.8 12 18.8S4.4 16.6 1.8 12Z|O12 12 3.5|O12 12 1.5',
  ear: 'M7 9.2a5.2 5.2 0 0 1 10.4 0c0 4-3.6 4.6-3.8 8.2-.1 2-1.4 3.4-3.2 3.4S7.4 19.4 7.4 17.6|M9.8 9.6a2.4 2.4 0 0 1 4.8 0c0 1.8-1.8 2-1.9 3.8',
  hand: 'M7.5 12.5V6.2a1.5 1.5 0 0 1 3 0V4.4a1.5 1.5 0 0 1 3 0v1.4a1.5 1.5 0 0 1 3 0v2.4a1.5 1.5 0 0 1 3 0v6.6c0 4-2.6 6.6-6.2 6.6-3 0-4.6-1.2-6-3.6L4.4 13.6c-.9-1.6 1.2-2.9 2.4-1.6Z|M10.5 6.2v5.3M13.5 5.8v5.7M16.5 8.2v3.6',
  heart: 'M12 20.4C5.6 16 2.8 12.6 2.8 8.9 2.8 6 5 3.9 7.6 3.9c1.8 0 3.4 1 4.4 2.7 1-1.7 2.6-2.7 4.4-2.7 2.6 0 4.8 2.1 4.8 5 0 3.7-2.8 7.1-9.2 11.5Z|M3.6 11.6h4.2l1.8-3 3 5.4 1.6-2.4h6.2',
  lungs: 'M10.2 9.4c-2-.6-6.6 4-7.2 9-.2 2 1.4 2.8 3.4 2.2l2.6-.8c.8-.2 1.2-.9 1.2-1.7ZM13.8 9.4c2-.6 6.6 4 7.2 9 .2 2-1.4 2.8-3.4 2.2l-2.6-.8c-.8-.2-1.2-.9-1.2-1.7Z|M12 2.8v7.4M12 10.2l-1.8 1.6M12 10.2l1.8 1.6',
  stomach: 'M9 2.8v4.4c0 2.2-5.6 3-5.6 8 0 3.6 2.8 6 6.4 6 6 0 10.8-4.4 10.8-10.2 0-2.6-1.7-4.4-3.9-4.4-1.6 0-2.8.8-3.5 2V2.8|M7 14.6c.4 1.8 1.8 2.8 3.6 2.8',
  bone: 'M7.3 13.9 13.9 7.3a2.6 2.6 0 1 1 4.6-1.8 2.6 2.6 0 1 1-1.8 4.6L10.1 16.7a2.6 2.6 0 1 1-4.6 1.8 2.6 2.6 0 1 1 1.8-4.6Z',
  pill: 'M4.25 13.25 13.25 4.25a4.6 4.6 0 0 1 6.5 6.5L10.75 19.75a4.6 4.6 0 0 1-6.5-6.5Z|M8.75 8.75l6.5 6.5',
  syringe: 'M7.4 16.6l-1.4-1.4a1 1 0 0 1 0-1.4l8-8 4.2 4.2-8 8a1 1 0 0 1-1.4 0Z|M2.8 21.2l4-4M16 4l4 4M18 6l3-3M8.8 11l2 2M11.4 8.4l2 2',
  medical: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  smile: 'O12 12 9.4|M8 14.4c1 1.6 2.3 2.4 4 2.4s3-.8 4-2.4|O8.8 9.8 1.1O15.2 9.8 1.1',
  sad: 'O12 12 9.4|M8 16.6c1-1.6 2.3-2.4 4-2.4s3 .8 4 2.4|O8.8 9.8 1.1O15.2 9.8 1.1',
  run: 'O14.8 4.4 2.1|M6.2 9.8l4-2.6 3.6 2-2.6 5 3.4 2.4-.6 4.8M11.2 14.2l-1.4 3-4.6 1M13.8 9.2l1.8 2.4 3.2-.4',
  // learning
  book: 'M12 6C9.8 4.4 6.8 3.8 2.8 4v14.6c4-.2 7 .4 9.2 2 2.2-1.6 5.2-2.2 9.2-2V4c-4-.2-7 .4-9.2 2Z|M12 6v14.6M6 8.4c1.2 0 2.2.2 3 .6M6 12c1.2 0 2.2.2 3 .6M18 8.4c-1.2 0-2.2.2-3 .6M18 12c-1.2 0-2.2.2-3 .6',
  pencil: 'M16.6 3.4l4 4L8.4 19.6 3.2 20.8l1.2-5.2Z|M13.8 6.2l4 4M4.4 15.6l4 4',
  bulb: 'M12 2.6a6.6 6.6 0 0 0-4 11.8c.9.7 1.4 1.6 1.4 2.8h5.2c0-1.2.5-2.1 1.4-2.8A6.6 6.6 0 0 0 12 2.6Z|M9.6 19.4h4.8M10.6 21.6h2.8',
  question: 'O12 12 9.4|M9 9.4a3 3 0 1 1 4.6 2.6c-1 .6-1.6 1.2-1.6 2.4|O12 17.2 1.1',
  target: 'O12 12 9.4|O12 12 5.4|O12 12 1.9',
  check: 'O12 12 9.4|M7.6 12.4l3 3 5.8-6.4',
  cross: 'O12 12 9.4|M8.6 8.6l6.8 6.8M15.4 8.6l-6.8 6.8',
  flag: 'M5 4h13l-2.6 4.5L18 13H5Z|M5 2.6v18.8',
  search: 'O10.4 10.4 7.2|M15.8 15.8l5.4 5.4',
  bars: 'R4 12 4 8 .8R10 4 4 16 .8R16 8.5 4 11.5 .8|M2.6 21.4h18.8',
  rise: '|M3.4 3v17.6H21M6.6 15.4l4.2-4.6 3.4 3 6-7.2M15.8 6.4h4.6v4.6',
  fall: '|M3.4 3v17.6H21M6.6 6.4l4.2 4.6 3.4-3 6 7.2M15.8 15.4h4.6v-4.6',
  calculator: 'R4.6 2.6 14.8 18.8 2|M8 6.4h8v3.4H8Z|O8.6 13.6 1O12 13.6 1O15.4 13.6 1O8.6 17.4 1O12 17.4 1O15.4 17.4 1',
  ruler: 'M3 16.2 16.2 3l4.8 4.8L7.8 21Z|M6.4 12.8l1.8 1.8M9.6 9.6l2.4 2.4M12.8 6.4l1.8 1.8',
  compasses: 'O12 4.6 2|M12 6.6 5.6 20.8M12 6.6l6.4 14.2M8 15.4a9.6 9.6 0 0 0 8 0',
  cap: 'M12 4 1.8 9.2 12 14.4l10.2-5.2ZM6 11.6v4.8c1.6 1.6 3.6 2.4 6 2.4s4.4-.8 6-2.4v-4.8|M22.2 9.2v5.6',
  school: 'M3 21V10.4L12 5l9 5.4V21Z|M12 5V2.4h4v2h-4M9.6 21v-5.2h4.8V21M6 14h1.6M16.4 14H18|O12 10.6 1.4',
  medal: 'O12 14.8 6.2|M8.2 9.6 5.4 2.8h4.2L12 7.8l2.4-5h4.2l-2.8 6.8M9.8 15l1.6 1.6 2.8-3.2',
  trophy: 'M7 3h10v6.4a5 5 0 0 1-10 0Z|M7 5H3.4c0 3.4 1.4 5.2 4 5.6M17 5h3.6c0 3.4-1.4 5.2-4 5.6M12 14.4v3.2M8 21.2c0-2.2 1.4-3.6 4-3.6s4 1.4 4 3.6Z',
  clock: 'O12 12 9.4|M12 6.4V12l3.8 2.4',
  calendar: 'R3 4.6 18 16.4 2|M3 9.6h18M8 2.6v4M16 2.6v4|O8 13.4 1O12 13.4 1O16 13.4 1O8 17.2 1O12 17.2 1',
  hourglass: 'M6 3h12c0 5-4.6 6.4-4.6 9s4.6 4 4.6 9H6c0-5 4.6-6.4 4.6-9S6 8 6 3Z|M4.6 3h14.8M4.6 21h14.8M9 18.2h6',
  loop: '|M4 10.6a8.4 8.4 0 0 1 14.6-3.8L20.8 9M20.8 3.6V9h-5.4M20 13.4a8.4 8.4 0 0 1-14.6 3.8L3.2 15M3.2 20.4V15h5.4',
  notes: 'R5 2.8 15 18.4 2|M9 2.8v18.4M12.4 8h4.4M12.4 11.6h4.4M3 7h3.4M3 12h3.4M3 17h3.4',
  speech: 'M4.6 3.6h14.8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7.6L7 20.8v-4.2H4.6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z|M7 8.4h10M7 12h6',
  chat: 'M3.8 3h10.4a1.8 1.8 0 0 1 1.8 1.8v5.4a1.8 1.8 0 0 1-1.8 1.8H8.4l-3.6 3V12h-1A1.8 1.8 0 0 1 2 10.2V4.8A1.8 1.8 0 0 1 3.8 3Z|M19 8.6h1.2A1.8 1.8 0 0 1 22 10.4v5.4a1.8 1.8 0 0 1-1.8 1.8h-1v3l-3.6-3h-4a1.8 1.8 0 0 1-1.6-1',
  puzzle: 'M4 8h4.2a2.5 2.5 0 1 1 4.6 0H17v4.2a2.5 2.5 0 1 1 0 4.6V21H4Z',
  scroll: 'M6 3h12.4a2.2 2.2 0 0 1 2.2 2.2V7h-4v11.8a2.2 2.2 0 0 1-2.2 2.2H5.6a2.2 2.2 0 0 1-2.2-2.2V17H6Z|M9 8h4.6M9 11.6h4.6M6 17h6.2v1.8a2.2 2.2 0 0 0 2.2 2.2M16.6 7V5.2A2.2 2.2 0 0 1 18.4 3',
  palette: 'M12 2.8a9.2 9.2 0 1 0 0 18.4c1.6 0 2.2-1 1.8-2.2-.6-1.8.4-3 2.2-3h2a3.2 3.2 0 0 0 3.2-3.4C20.8 7 17 2.8 12 2.8Z||O7.4 12 1.3O9.4 7.8 1.3O14.2 7 1.3O17.4 10.6 1.3',
  music: 'O6.4 18 2.9O17.4 16 2.9|M9.3 18V6.2l11-2.2v12',
  mic: 'R8.6 2.6 6.8 11.6 3.4|M5.4 11.4a6.6 6.6 0 0 0 13.2 0M12 18v3.4M8.6 21.4h6.8',
  headphones: 'R2.8 13 4.6 7.4 1.8R16.6 13 4.6 7.4 1.8|M3.4 14.4V12a8.6 8.6 0 0 1 17.2 0v2.4',
  camera: 'M3.4 6.8h4l1.6-2.6h6l1.6 2.6h4a1.4 1.4 0 0 1 1.4 1.4v10a1.4 1.4 0 0 1-1.4 1.4H3.4A1.4 1.4 0 0 1 2 18.2v-10a1.4 1.4 0 0 1 1.4-1.4Z|O12 13 4',
  film: 'R2.6 4.6 18.8 14.8 2||M10 8.4v7.2l5.8-3.6Z',
  newspaper: 'M3 4.4h14.6V19a2 2 0 0 0 2 2H5a2 2 0 0 1-2-2Z|M17.6 8.6h3.8V19a1.9 1.9 0 0 1-3.8 0M6.4 8h7.8v4H6.4ZM6.4 15.4h7.8M6.4 18h5',
  megaphone: 'M3 9.6h4.4L18 4v15.4L7.4 13.8H3Z|M7.4 13.8l1.8 6.2h2.6l-1.4-4.8M20.8 9.6v4.2',
  dice: 'R3.6 3.6 16.8 16.8 3||O8.4 8.4 1.5O15.6 8.4 1.5O12 12 1.5O8.4 15.6 1.5O15.6 15.6 1.5',
  game: 'M7 6.6h10a5.4 5.4 0 0 1 5.2 6.6l-.8 3.2c-.6 2.4-3.4 2.8-4.8.8l-1-1.4H8.4l-1 1.4c-1.4 2-4.2 1.6-4.8-.8l-.8-3.2A5.4 5.4 0 0 1 7 6.6Z|M7.6 9.6v4M5.6 11.6h4|O15.4 12.8 1.1O17.8 10.4 1.1',
  // computing
  server: 'R3 3 18 7.4 1.6R3 13.6 18 7.4 1.6|M12 6.7h5.6M12 17.3h5.6|O7 6.7 1.1O7 17.3 1.1',
  database: 'M3.6 5.6C3.6 3.8 7.4 2.6 12 2.6s8.4 1.2 8.4 3v12.8c0 1.8-3.8 3-8.4 3s-8.4-1.2-8.4-3Z|M3.6 5.6c0 1.8 3.8 3 8.4 3s8.4-1.2 8.4-3M3.6 12c0 1.8 3.8 3 8.4 3s8.4-1.2 8.4-3',
  browser: 'R2.4 3.6 19.2 16.8 2|M2.4 8.6h19.2M6 12.6h7M6 16.2h12|O5.6 6.1 .9O8.6 6.1 .9O11.6 6.1 .9',
  phone: 'R6.4 2.4 11.2 19.2 2.2|M10.4 18.6h3.2',
  laptop: 'R4 4.4 16 11.2 1.6|M1.8 19.2h20.4',
  cloud: 'M7 19a4.8 4.8 0 0 1-.6-9.6A6.2 6.2 0 0 1 18.4 10.6 4.3 4.3 0 0 1 17.8 19Z',
  chip: 'R6 6 12 12 1.6|M9.6 9.6h4.8v4.8H9.6ZM9 6V2.8M15 6V2.8M9 21.2V18M15 21.2V18M6 9H2.8M6 15H2.8M21.2 9H18M21.2 15H18',
  disk: 'R3 4 18 16 2|O12 11 4.4M6 17.4h4|O12 11 1.2O17.6 17.4 1',
  network: 'R9 2.6 6 5 1R2.4 16.4 6 5 1R15.6 16.4 6 5 1|M12 7.6v4.6M5.4 16.4v-4.2h13.2v4.2',
  lock: 'R4.4 10.4 15.2 11 2|M8 10.4V7a4 4 0 0 1 8 0v3.4M12 14.6v2.8',
  key: 'O8 15.6 5|M11.6 12 20.4 3.2M16.4 7.2l3 3M13.6 10l2 2|O7 16.6 1.2',
  code: '|M8 6.4 2.6 12 8 17.6M16 6.4l5.4 5.6L16 17.6M13.6 4.4l-3.2 15.2',
  bug: 'M12 7c3 0 5 2.6 5 6.4S15 20.6 12 20.6 7 17.2 7 13.4 9 7 12 7Z|M12 11v9.6M9 7.4a3 3 0 0 1 6 0M7 13.4H2.8M21.2 13.4H17M7.6 10 4 7M16.4 10 20 7M7.8 17.4 4.4 20.4M16.2 17.4l3.4 3',
  gear: 'M10.2 2.9h3.6l.6 2.6 1.9.8 2.3-1.4 2.5 2.5-1.4 2.3.8 1.9 2.6.6v3.6l-2.6.6-.8 1.9 1.4 2.3-2.5 2.5-2.3-1.4-1.9.8-.6 2.6h-3.6l-.6-2.6-1.9-.8-2.3 1.4-2.5-2.5 1.4-2.3-.8-1.9-2.6-.6v-3.6l2.6-.6.8-1.9-1.4-2.3 2.5-2.5 2.3 1.4 1.9-.8Z|O12 12.2 3.2',
  sliders: 'O5 13 2.2O12 8.6 2.2O19 15 2.2|M5 3v7.8M5 15.2V21M12 3v3.4M12 10.8V21M19 3v9.8M19 17.2V21',
  file: 'M5.4 2.6h8.4l5 5v13.8H5.4Z|M13.8 2.6v5h5M8.6 12.4h7M8.6 16.2h7',
  folder: 'M2.6 5.4h6.6l2.2 2.8h10v11.4H2.6Z',
  mail: 'R2.4 4.8 19.2 14.4 1.8|M3 6.4l9 7 9-7',
  bell: 'M5.4 17c1.2-1.4 1.6-3 1.6-6.2C7 7.4 9 5 12 5s5 2.4 5 5.8c0 3.2.4 4.8 1.6 6.2Z|M12 5V2.8M10 19.8a2.2 2.2 0 0 0 4 0',
  funnel: 'M3 4h18l-7 8.4V20l-4-2.4v-5.2Z',
  inward: 'M4 14v5.4A1.6 1.6 0 0 0 5.6 21h12.8a1.6 1.6 0 0 0 1.6-1.6V14|M12 3v12M7.4 10.6 12 15.2l4.6-4.6',
  outward: 'M4 14v5.4A1.6 1.6 0 0 0 5.6 21h12.8a1.6 1.6 0 0 0 1.6-1.6V14|M12 15.6V3.4M7.4 8 12 3.4 16.6 8',
  send: 'M21.4 2.6 2.4 10l7.4 3 3 7.6Z|M21.4 2.6 9.8 13',
  link: '|M10 14a4.6 4.6 0 0 0 6.6.2l3-3a4.6 4.6 0 0 0-6.5-6.5l-1.5 1.5M14 10a4.6 4.6 0 0 0-6.6-.2l-3 3a4.6 4.6 0 0 0 6.5 6.5l1.5-1.5',
  branch: 'O6 5.4 2.6O6 18.6 2.6O18 7.4 2.6|M6 8v8M18 10c0 4-4.4 4.4-9.6 6.6',
  box: 'M12 2.8l8.6 4.6v9.4L12 21.4l-8.6-4.6V7.4Z|M3.4 7.4 12 12l8.6-4.6M12 12v9.4M7.8 5.1l8.6 4.7',
  list: '|M8.6 5.6h12M8.6 12h12M8.6 18.4h12|O4.2 5.6 1.4O4.2 12 1.4O4.2 18.4 1.4',
  table: 'R3 4 18 16 1.6|M3 9.4h18M3 14.8h18M9.6 4v16',
  plug: 'M6.4 8h11.2v3.6a5.6 5.6 0 0 1-11.2 0Z|M9 8V3.4M15 8V3.4M12 17.2v4.2',
  shield: 'M12 2.6l8 3v5.8c0 4.8-3 8.2-8 10-5-1.8-8-5.2-8-10V5.6Z|M8.4 12l2.6 2.6 4.8-5.2',
  terminal: 'R2.6 4 18.8 16 2|M6.6 9l3.4 3-3.4 3M12.4 15.4h5',
  wrench: 'M20.6 6.4l-3.2 3.2-3-3 3.2-3.2a5.2 5.2 0 0 0-6.8 6.6l-7.6 7.6a2.1 2.1 0 0 0 3 3l7.6-7.6a5.2 5.2 0 0 0 6.8-6.6Z',
  hammer: 'M10.4 5.6l3.2-3.2 7.4 7.4-3.2 3.2-2.4-.6-4.4-4.4Z|M12.8 9.8 3.4 19.2a1.6 1.6 0 0 0 2.2 2.2l9.4-9.4',
  trash: 'M5 7h14l-1.2 14H6.2Z|M3 7h18M9 7V3.6h6V7M10 11v6M14 11v6',
  recycle: '|M8.2 8.6 11 3.8a1.2 1.2 0 0 1 2 0l2.4 4M17 5.2l-1.4 3-3.2-.8M18.6 12l2.4 4.2a1.2 1.2 0 0 1-1 1.8h-5M16.6 15.6l-2 2.4 2 2.6M10 18H4.6a1.2 1.2 0 0 1-1-1.8L6.2 12M3.6 13l2.8-1.4 1.2 3',
  signal: '|M2.6 9.4a13.4 13.4 0 0 1 18.8 0M5.8 13a8.8 8.8 0 0 1 12.4 0M9 16.4a4.2 4.2 0 0 1 6 0|O12 19.6 1.4',
  sound: 'M3 9h4l5.4-4.6v15.2L7 15H3Z|M15.6 8.8a4.6 4.6 0 0 1 0 6.4M18.4 6a8.6 8.6 0 0 1 0 12',
  printer: 'R3.4 8.6 17.2 8.8 1.6|M7 8.6V3h10v5.6M7 13.6h10V21H7Z',
  keyboard: 'R2 6 20 12 2|M7.6 14.8h8.8|O6 10 .9O9 10 .9O12 10 .9O15 10 .9O18 10 .9',
  pointer: 'M5 3.4l14.4 7.8-6.2 2-2.4 6Z|M13.2 13.2l5 6.4',
  badge: 'R2.4 4.6 19.2 14.8 2|O8 10.4 2.2M4.8 16c.4-1.8 1.6-2.6 3.2-2.6s2.8.8 3.2 2.6M14.4 9.6h4M14.4 13.4h4',
  binary: 'R4 3.6 5 7.4 2.5R14.6 13 5 7.4 2.5|M15.6 5l2-1.4V11M5.4 14.4l2-1.4v7.4',
  stack: 'M12 2.8 2.6 8l9.4 5.2L21.4 8Z|M2.6 12l9.4 5.2 9.4-5.2M2.6 16l9.4 5.2 9.4-5.2',
  tag: 'M3 3h8.4l9.6 9.6-8.4 8.4L3 11.4Z||O7.4 7.4 1.5',
  power: '|M12 2.8v8.6M7.4 6a8 8 0 1 0 9.2 0',
  play: 'O12 12 9.4||M9.8 7.6v8.8l7-4.4Z',
  stop: 'O12 12 9.4||R8.4 8.4 7.2 7.2 1.2',
  alert: 'M12 3 22 20.4H2Z|M12 9.4v5|O12 17.4 1.1',
  swap: '|M4 8.4h15M15 4.4l4 4-4 4M20 15.6H5M9 11.6l-4 4 4 4',
  fork: '|M12 21v-8M12 13 5 5M12 13l7-8M5 10V5h5M19 10V5h-5',
  merge: '|M6 3.4v4c0 3.4 6 3.2 6 7.4v6M18 3.4v4c0 3.4-6 3.2-6 7.4M8.4 17.2l3.6 3.6 3.6-3.6',
  scissors: 'O5.8 6.4 2.9O5.8 17.6 2.9|M8.2 8 20 18.4M8.2 16 20 5.6',
  // science
  flask: 'M10 3v6L4.6 18.4a1.9 1.9 0 0 0 1.6 2.8h11.6a1.9 1.9 0 0 0 1.6-2.8L14 9V3Z|M8.6 3h6.8M7 15.2h10|O10.4 18.2 .9O13.8 17.8 .9',
  atom: '|M2.4 12a9.6 3.8 0 1 0 19.2 0 9.6 3.8 0 1 0-19.2 0ZM7.2 3.7A9.6 3.8 60 1 0 16.8 20.3 9.6 3.8 60 1 0 7.2 3.7ZM16.8 3.7A9.6 3.8 120 1 0 7.2 20.3 9.6 3.8 120 1 0 16.8 3.7Z|O12 12 1.9',
  molecule: 'O6 16.6 3.2O13.4 7.4 3.8O19.4 16.6 2.6|M8.2 14.2l2.8-3.6M15.6 10.6l2.2 3.6',
  magnet: 'M4 3.4h5.2v8.4a2.8 2.8 0 0 0 5.6 0V3.4H20v8.4a8 8 0 0 1-16 0Z|M4 7.6h5.2M14.8 7.6H20',
  bolt: 'M13.4 2.4 4.6 13.6h6.2l-1 8 9.6-12h-6.6Z',
  battery: 'R2.4 7 17 10 2|M21.6 10.4v3.2M6.4 10.4v3.2M10 10.4v3.2M13.6 10.4v3.2',
  thermometer: 'M9.4 13.4V5.2a2.6 2.6 0 0 1 5.2 0v8.2a4.6 4.6 0 1 1-5.2 0Z|M12 8.6v8M17.4 5h2.6M17.4 8.6h2.6|O12 17.2 2',
  flame: 'M12.4 2.4c.6 3.6-5.8 6-5.8 12.2A5.6 5.6 0 0 0 12 21.6c3.4 0 6-2.6 6-6.4 0-2.8-1.4-4.6-2.4-6-.4 1.6-1 2.4-2 2.8.6-3-.2-7.2-1.2-9.6Z|M12 21.6c-1.8 0-2.8-1.4-2.8-3 0-1.8 1.6-2.6 2.6-4.4 1.6 1.2 2.8 2.6 2.8 4.4 0 1.8-1 3-2.6 3Z',
  snow: '|M12 2.6v18.8M3.8 7.3l16.4 9.4M20.2 7.3 3.8 16.7M9.4 4l2.6 2.4L14.6 4M9.4 20l2.6-2.4 2.6 2.4M4 10.8l3.4-1-.8-3.4M20 13.2l-3.4 1 .8 3.4M4 13.2l3.4 1-.8 3.4M20 10.8l-3.4-1 .8-3.4',
  drop: 'M12 2.6c3.4 4.4 6.6 8 6.6 12a6.6 6.6 0 0 1-13.2 0c0-4 3.2-7.6 6.6-12Z|M8.6 15a3.6 3.6 0 0 0 3 3.4',
  rain: 'M7 14.4a4.2 4.2 0 0 1-.4-8.4A5.8 5.8 0 0 1 17.8 7a3.8 3.8 0 0 1-.4 7.4Z|M8 17.4l-1 3.2M12.4 17.4l-1 3.2M16.8 17.4l-1 3.2',
  steam: '|M4 21h16M7 17.4c-1.6-2 1.6-3.4 0-5.4s1.6-3.4 0-5.4M12 17.4c-1.6-2 1.6-3.4 0-5.4s1.6-3.4 0-5.4M17 17.4c-1.6-2 1.6-3.4 0-5.4s1.6-3.4 0-5.4',
  sun: 'O12 12 4.4|M12 2.4v2.4M12 19.2v2.4M2.4 12h2.4M19.2 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M5.2 18.8l1.7-1.7M17.1 6.9l1.7-1.7',
  moon: 'M20.4 14.6A9 9 0 1 1 9.4 3.6a7.2 7.2 0 0 0 11 11Z',
  star: 'M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4-5.7-3.2-5.7 3.2 1.2-6.4L2.8 9.5l6.4-.8Z',
  earth: 'O12 12 9.4|M2.6 12h18.8M12 2.6c3 2.6 4.4 5.8 4.4 9.4S15 18.8 12 21.4C9 18.8 7.6 15.6 7.6 12S9 5.2 12 2.6Z',
  rocket: 'M12 2.2c3.2 2.4 4.6 5.6 4.6 9.2 0 2-.4 3.8-1 5.4H8.4c-.6-1.6-1-3.4-1-5.4 0-3.6 1.4-6.8 4.6-9.2Z|O12 9.6 1.9M7.4 12.6 4 16v3.4l4.4-2.6M16.6 12.6 20 16v3.4l-4.4-2.6M10.4 19.4v2.2M13.6 19.4v2.2',
  telescope: 'M2.6 13.2 16.2 5.4l2.8 4.8L5.4 18Z|M17.6 4.4l3.4 6M11.4 15 8 21.4M12.6 14.4l4 7',
  microscope: 'M8.4 4l3.8-1.4 3.4 9-3.8 1.4Z|M5 21.4h14M8.6 21.4a7.2 7.2 0 0 0 6.6-12.4M5.4 17h7',
  dna: '|M7 2.4c0 6.4 10 6.2 10 12.4 0 3-1.4 5-3.2 6.8M17 2.4c0 6.4-10 6.2-10 12.4 0 3 1.4 5 3.2 6.8M8.2 5.6h7.6M10 8.6h4M8.4 12.4h7.2M7.4 16h9.2M8.6 19h6.8',
  cell: 'O12 12 9.4|O13 11.4 3.7M5.4 14.4c1-.9 1.8.5 2.8-.4M7.4 7.6c1-.9 1.8.5 2.8-.4M12.6 18.2c1-.9 1.8.5 2.8-.4|O13 11.4 1.4',
  virus: 'O12 12 5.4|M12 6.6V3M12 21v-3.6M6.6 12H3M21 12h-3.6M8.2 8.2 5.6 5.6M18.4 18.4l-2.6-2.6M8.2 15.8l-2.6 2.6M18.4 5.6l-2.6 2.6M10.6 3h2.8M10.6 21h2.8M3 10.6v2.8M21 10.6v2.8|O10.4 10.8 1O13.8 13.2 1',
  cocoon: 'M12 6.6c3.6 1.4 4.8 4.4 4.4 7.6-.4 3.4-2.4 6-4.4 7.2-2-1.2-4-3.8-4.4-7.2-.4-3.2.8-6.2 4.4-7.6Z|M3 4.2h18M12 4.2v2.4M8 11.4c2.6 1.4 5.4 1.4 8 0M7.7 15c2.8 1.5 5.8 1.5 8.6 0M9.4 18.4c1.7.9 3.5.9 5.2 0',
  egg: 'M12 2.8c3.8 0 6.8 5.4 6.8 10.4a6.8 6.8 0 0 1-13.6 0C5.2 8.2 8.2 2.8 12 2.8Z|M8.4 13.6a3.8 3.8 0 0 0 2.6 3.6',
  worm: 'O5.4 14.8 3O9.8 12.8 3O14.4 13.8 3O18.4 11 2.8|M18.8 8.2l1.2-2.8M20.6 9l2-1.8|O19.2 10.4 .9',
  butterfly: 'M12 8C10 3.6 4 2.6 3 5.6s1.6 6.4 5 6.8c-3 .6-4 3-3 5.4s5.4 2.4 7-2.4c1.6 4.8 6 4.8 7 2.4s0-4.8-3-5.4c3.4-.4 6-3.8 5-6.8s-7-2-9 2.4Z|M12 8v9.6M12 8l-2.2-4M12 8l2.2-4',
  leaf: 'M20.6 3.4C10 3.2 4 7.2 4 13.6c0 3.8 2.6 6.2 6 6.2 6.6 0 10.6-6 10.6-16.4Z|M3 21.4C6 15.4 10 11.4 15 9',
  tree: 'M12 2.6a5.4 5.4 0 0 0-5.2 4A4.8 4.8 0 0 0 7.6 16h8.8a4.8 4.8 0 0 0 .8-9.4A5.4 5.4 0 0 0 12 2.6Z|M12 21.4v-10M12 15.4l3-3M12 13.6l-2.6-2.6',
  flower: 'O12 5.4 2.8O16.4 8.6 2.8O14.7 13.7 2.8O9.3 13.7 2.8O7.6 8.6 2.8|M12 16v5.6M12 20c1.6-2 3.2-2.4 5-2.4|O12 10 2.2',
  sprout: 'M12 12.6C12 8 9 5.4 3.8 5.4 3.8 10 6.8 12.6 12 12.6ZM12 10.6c0-4.2 2.6-6.8 8.2-6.8 0 4.8-2.8 6.8-8.2 6.8Z|M12 21.4V10.6M7 21.4h10',
  grass: '|M3 21.4h18M6 21.4c0-5-1-8-2.6-10.4M6 21.4C6.4 16 7 12 8.6 8.4M12 21.4c0-6-.4-10-1.2-13.8M12 21.4c.4-5 1.4-8.4 3.4-11.4M18 21.4c0-5 .8-8 2.6-10.4M18 21.4c-.2-4-.8-7-2-9.6',
  fish: 'M2.6 12C5.4 7.6 9 5.8 12.6 5.8c3 0 5 1.6 6.2 3.6L22 7v10l-3.2-2.4c-1.2 2-3.2 3.6-6.2 3.6-3.6 0-7.2-1.8-10-6.2Z|M11.4 8.6c1.2 2.2 1.2 4.6 0 6.8|O7.4 11 1.1',
  bird: 'M2.6 8.8l3.2-1.4A4.7 4.7 0 0 1 14.8 8.8c.6 1.6 3.6 2.6 6.8 6.6-2.4.6-4 .2-5.4-.4-1.4 2-3.6 3.2-6.4 3.2-4 0-6.6-2.8-6.6-6.4 0-1.2.2-2.2.4-3Z|M9.4 18.2v3.2M12.6 17.8v3.6M9.6 12.4c1.8 1.4 4 1.8 6.6 2.6|O9 8.2 1',
  rabbit: 'M9 9.6C7.2 6.4 7 3 8.6 2.6S11.6 5 12 8.4c.4-3.4 1.8-6.2 3.4-5.8S16.8 6.4 15 9.6c2.2 1 3.6 2.8 3.6 5.2 0 3.8-2.8 6.4-6.6 6.4s-6.6-2.6-6.6-6.4c0-2.4 1.4-4.2 3.6-5.2Z|M10.8 17l1.2 1 1.2-1|O9.6 13.8 1.1O14.4 13.8 1.1',
  snake: '|M4 19.6h11.4a3.6 3.6 0 0 0 0-7.2H9a3.4 3.4 0 0 1 0-6.8h7.4c2 0 3.4-.8 4.4-2.2M16.4 5.6c2 .4 3.4 1.4 4.2 3|O16 4.2 .9',
  cat: 'M4.8 4.3l3.9 2.9a9.4 9.4 0 0 1 6.6 0l3.9-2.9c.5-.3 1 0 1 .6v8.3c0 4.4-3.7 7.8-8.2 7.8S3.8 17.6 3.8 13.2V4.9c0-.6.5-.9 1-.6Z|M12 15.4v1.2M9.8 17.2c.9.8 1.7.7 2.2-.6.5 1.3 1.3 1.4 2.2.6M1.8 13.4l3.4.8M2.2 17.2l3.2-.9M22.2 13.4l-3.4.8M21.8 17.2l-3.2-.9|O8.6 12 1.2O15.4 12 1.2',
  dog: 'M7.6 5.2C8.8 4.1 10.3 3.6 12 3.6s3.2.5 4.4 1.6c2.5-1 4.8 0 5.2 2.6.4 2.8-.4 5.9-2.4 6.4-.6 3.8-3.4 6.4-7.2 6.4s-6.6-2.6-7.2-6.4C2.8 13.7 2 10.6 2.4 7.8 2.8 5.2 5.1 4.2 7.6 5.2Z|M7.6 5.2C5.8 7.2 5.8 10.8 4.8 14.2M16.4 5.2C18.2 7.2 18.2 10.8 19.2 14.2M12 15v1.6M9.6 17c.8.8 1.8.8 2.4-.4.6 1.2 1.6 1.2 2.4.4|O8.9 10.8 1.2O15.1 10.8 1.2O12 14.2 1.5',
  paw: 'M12 12c2.8 0 5.6 3.2 5.6 5.8 0 2-1.4 3-3 3-1 0-1.6-.6-2.6-.6s-1.6.6-2.6.6c-1.6 0-3-1-3-3C6.4 15.2 9.2 12 12 12ZO4.8 10.8 2O9.2 6 2.1O14.8 6 2.1O19.2 10.8 2',
  wave: '|M2.4 8.6c2.4-3.6 4.8-3.6 7.2 0s4.8 3.6 7.2 0c1.4-2.1 3-2.9 4.8-2.6M2.4 16.6c2.4-3.6 4.8-3.6 7.2 0s4.8 3.6 7.2 0c1.4-2.1 3-2.9 4.8-2.6',
  sine: '|M2.4 12c2.4-9 5.8-9 9.6 0s7.2 9 9.6 0M2 12h20',
  mountain: 'M1.8 20 9 6.4l4.2 7.4 2.4-3.8L22.2 20Z|M6.6 11l2.4 1.8L11.4 11',
  volcano: 'M2 21 8.4 9.6h7.2L22 21Z|M8.4 9.6c1 1.8 2.2 1.8 3.4.6 1.2 1.4 2.6 1.2 3.8-.6M12 7V3M8.6 6 7 3.4M15.4 6 17 3.4',
  wind: '|M2.6 8.6h11a2.8 2.8 0 1 0-2.6-3.8M2.6 12.4h15.6a3 3 0 1 1-2.8 4M2.6 16.2h7.4a2.6 2.6 0 1 1-2.4 3.6',
  rock: 'M3 19.4 5.4 10l5.2-5 7 2.4L21.4 14l-1.8 5.4Z|M10.6 5l1.8 6.2-4 8.2M12.4 11.2l9 2.8',
  crystal: 'M12 2.6l6 4.4v8.4l-6 6-6-6V7Z|M6 7l6 3.4L18 7M12 10.4v11',
  bubbles: 'O8 15.4 4.6O16.8 10.4 3.4O9.4 5.4 2.4|M5.8 14.6a2.4 2.4 0 0 1 2-1.8',
  balance: 'M1.8 13.4 4.8 6.6l3 6.8a3.1 3.1 0 0 1-6 0ZM16.2 13.4l3-6.8 3 6.8a3.1 3.1 0 0 1-6 0Z|M12 3v17.6M7.4 21h9.2M4.8 6.6 12 5l7.2 1.6',
  weight: 'M6 8.6h12l2.6 12.2H3.4Z|O12 5.6 2.9',
  gauge: 'M3.4 18a9.4 9.4 0 1 1 17.2 0Z|M12 14.4l4-4.8M6 13.8h1.4M16.6 13.8H18M12 7.4v1.4|O12 14.4 1.5',
  // movement
  car: 'M2.6 16.8v-4.2l2.4-1.2 2-4.4h9l3 4.4 2.4 1.2v4.2Z|M5 11.4h14M11.4 7v4.4|O7.2 17 2.2O16.8 17 2.2',
  train: 'R5 2.8 14 14.6 3|M5 11h14M8.4 6.2h7.2M7.6 17.4 5 21.4M16.4 17.4l2.6 4M6.8 19.6h10.4|O8.4 14.2 1.1O15.6 14.2 1.1',
  plane: 'M10.4 9.4V4.6c0-1.2.6-2.4 1.6-2.4s1.6 1.2 1.6 2.4v4.8l7.8 4.8v2.2l-7.8-2.2v4l2.2 1.8v1.6L12 20.6l-3.8 1V20l2.2-1.8v-4L2.6 16.4v-2.2Z',
  ship: 'M2.6 14.4h18.8L19 20.4H5ZM6.4 14.4V9.6h11.2v4.8Z|M12 9.6V3.4M12 3.8l4 1.8-4 1.8',
  truck: 'R1.8 6 12.2 10.8 1.2M14 9.6h4.4l3.8 3.8v3.4H14Z||O6.4 17.6 2.2O17.6 17.6 2.2',
  bike: '|O6 16 3.8O18 16 3.8M6 16l3.6-7h5.2L18 16M9.6 9l3 7H6M14.8 9l-2.2 7M8 9h2.6M14.8 9V6.4h2.4',
  traffic: 'R7.4 2.6 9.2 18.8 3|O12 7 1.7O12 17 1.7|O12 12 1.7',
  ball: 'O12 12 9.4|M12 8l3.8 2.8-1.4 4.4H9.6l-1.4-4.4ZM12 8V2.8M15.8 10.8l5-1.6M14.4 15.2l3 4.4M9.6 15.2l-3 4.4M8.2 10.8l-5-1.6',
  // society
  coins: 'M3 6.6C3 5 6 3.8 9.6 3.8s6.6 1.2 6.6 2.8V10c0 1.6-3 2.8-6.6 2.8S3 11.6 3 10ZM7.8 13v4.2c0 1.6 3 2.8 6.6 2.8s6.6-1.2 6.6-2.8v-3.6c0-1.4-2-2.4-4.8-2.7|M3 6.6c0 1.6 3 2.8 6.6 2.8s6.6-1.2 6.6-2.8M7.8 14.2c0 1.5 3 2.6 6.6 2.6s6.6-1.1 6.6-2.6',
  bank: 'M12 2.8 2.6 8v2h18.8V8Z|M5.4 10v7.4M9.8 10v7.4M14.2 10v7.4M18.6 10v7.4M3.4 17.4h17.2M2.4 21h19.2',
  card: 'R2.2 4.8 19.6 14.4 2|M2.2 9.6h19.6M6 15h4',
  cart: 'M6.2 7.2h15l-2 8.6H8Z|M2.4 3.6h2.8l3 12.2|O9.4 19.6 1.7O17.6 19.6 1.7',
  shop: 'M3.4 3.6h17.2l1.2 5.6a2.9 2.9 0 0 1-4.9 1.2 3.3 3.3 0 0 1-4.9 0 3.3 3.3 0 0 1-4.9 0 2.9 2.9 0 0 1-4.9-1.2Z|M4.4 11.4V21h15.2v-9.6M9.4 21v-5.6h5.2V21',
  factory: 'M2.6 21V9.6l5.6 3.6V9.6l5.6 3.6V3.4h4.4L21.4 21Z|M6.4 17h2M11 17h2M15.6 17h2',
  building: 'R5 2.8 14 18.4 1.2|M9 7h1.6M13.4 7H15M9 11h1.6M13.4 11H15M10 21.2v-5h4v5',
  house: 'M3 11.4 12 3.4l9 8V21H3Z|M9.6 21v-6h4.8v6',
  receipt: 'M5 2.8h14v18.6l-2.4-1.6-2.3 1.6-2.3-1.6-2.3 1.6-2.3-1.6L5 21.4Z|M8.6 7.6h6.8M8.6 11.4h6.8M8.6 15.2h4',
  handshake: 'M2.2 7.4 6.6 5.6 12 7.6l5.4-2 4.4 1.8v7.4l-3.4.8-5 4.2a2 2 0 0 1-2.6 0l-5.2-4.4-3.4-.6Z|M12 7.6 8.4 11a1.7 1.7 0 0 0 2.4 2.4l2.4-2 5.2 4.2',
  crown: 'M3 7.4l4.6 4L12 4.6l4.4 6.8 4.6-4-1.6 11.2H4.6Z|M5 21.4h14',
  swords: '|M3.4 3.4l12 12M20.6 3.4l-12 12M3.4 3.4v3.4l9 9M20.6 3.4v3.4l-9 9M13.6 18.4l4.8-4.8M10.4 18.4l-4.8-4.8M16.6 16.6l4 4M7.4 16.6l-4 4',
  castle: 'M3.4 21V3.4h3v2h2.8v-2h5.6v2h2.8v-2h3V21Z|M9.6 21v-4.2a2.4 2.4 0 0 1 4.8 0V21M3.4 9h17.2',
  vote: 'R3 11.4 18 9.8 1.4|M8 11.4V3.4h8v8M7 15.4h10M10 7.2l1.6 1.6 2.6-3',
  pin: 'M12 21.6C7.4 16.6 5 13 5 9.6a7 7 0 0 1 14 0c0 3.4-2.4 7-7 12Z|O12 9.6 2.5',
  map: 'M2.8 5.4 9 3l6 2.4L21.2 3v15.6L15 21l-6-2.4-6.2 2.4Z|M9 3v15.6M15 5.4V21',
  compass: 'O12 12 9.4|M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4Z',
  wheat: 'M12 9.6C9 9.6 7.4 8 7.4 5.2c3 0 4.6 1.6 4.6 4.4ZM12 9.6c3 0 4.6-1.6 4.6-4.4-3 0-4.6 1.6-4.6 4.4ZM12 14.2c-3 0-4.6-1.6-4.6-4.4 3 0 4.6 1.6 4.6 4.4ZM12 14.2c3 0 4.6-1.6 4.6-4.4-3 0-4.6 1.6-4.6 4.4ZM12 18.8c-3 0-4.6-1.6-4.6-4.4 3 0 4.6 1.6 4.6 4.4ZM12 18.8c3 0 4.6-1.6 4.6-4.4-3 0-4.6 1.6-4.6 4.4Z|M12 21.8V8M12 5.4V2.4',
  apple: 'M12 7.4c-1.6-1-5.8-1.4-7.4 2-1.8 4 .8 11.8 4.8 11.8 1 0 1.6-.6 2.6-.6s1.6.6 2.6.6c4 0 6.6-7.8 4.8-11.8-1.6-3.4-5.8-3-7.4-2Z|M12 7.4c0-2 .6-3.6 2.4-4.8',
  cup: 'M4 8h13v6.4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z|M17 9.6h1.4a2.8 2.8 0 0 1 0 5.6h-1.6M7.6 5.4V3.2M10.6 5.4V3.2M13.6 5.4V3.2M3 21.8h15',
  pot: 'M4 10h16v7a3.4 3.4 0 0 1-3.4 3.4H7.4A3.4 3.4 0 0 1 4 17Z|M1.8 12.4H4M20 12.4h2.2M3 10h18M9 7c-.8-1 .8-1.8 0-3M14 7c-.8-1 .8-1.8 0-3',
  bowl: 'M2.6 11.6h18.8c0 4.4-2.8 7.2-6 8.6H8.6c-3.2-1.4-6-4.2-6-8.6Z|M8 8.6c-1-1.2 1-2 0-3.4M12 8.6c-1-1.2 1-2 0-3.4M16 8.6c-1-1.2 1-2 0-3.4',
  bread: 'M5.6 11a3.5 3.5 0 0 1 0-6.8h12.8a3.5 3.5 0 0 1 0 6.8v9.4H5.6Z|M9 8v2.4M12 8v2.4M15 8v2.4',
  banana: 'M5.4 3.2c-.6 1 .2 1.8.4 3 1 6.6 5.6 11.2 12.4 11.4 1.4 0 2.4.4 3 1.4-1 1.6-3 2.4-5.6 2.4C8.4 21.4 3 15.4 3 8.4c0-2 .4-4 1-5.4Z|M7.4 11.6c1.8 4.2 5 6.8 9.6 7.4',
  orange: 'O12 13.4 7.8|M12 5.6c.2-1.6 1-2.6 2.6-3M12 5.6C9.8 5.4 8.2 4.4 7.6 2.6 9.8 2.4 11.4 3.4 12 5.6Z|O9.4 11 .7O14.4 10.4 .7O12.4 14.6 .7O8.8 15.6 .7O15.6 15.6 .7',
  grapes: 'O8.2 10.4 2.5O13 10.4 2.5O10.6 14.4 2.5O15.4 14.4 2.5O13 18.4 2.5|M12.8 8c.2-2.2 1.2-3.8 3.4-4.8M12.6 5.8C10.6 5.8 9 5 8 3.2c2.2-.4 3.8.4 4.6 2.6Z',
  bus: 'R3 5 18 12.6 2.4|M3 11h18M8.8 5v6M15.2 5v6M5.4 14.4h2M16.6 14.4h2|O7.4 18.6 2O16.6 18.6 2',
  gift: 'R3 8.4 18 4.4 .8R4.6 12.8 14.8 8.4 .8|M12 8.4v12.8M12 8.4C9 8.4 7 7.4 7 5.4S10.8 3 12 8.4C13.2 3 17 3.4 17 5.4s-2 3-5 3',
  ticket: 'M2.6 6h18.8v4a2 2 0 0 0 0 4v4H2.6v-4a2 2 0 0 0 0-4Z|M14.6 6.6v2M14.6 11v2M14.6 15.4v2',
  umbrella: 'M12 3.4a9.4 9.4 0 0 1 9.4 9.2H2.6A9.4 9.4 0 0 1 12 3.4Z|M12 2v1.4M12 12.6v6a2.2 2.2 0 0 0 4.4 0',
  stethoscope: 'O18.8 11.6 2.2|M5.6 3v5.6a4.4 4.4 0 0 0 8.8 0V3M10 13v3.2a4.4 4.4 0 0 0 8.8 0v-2.4M4 3h3.2M12.8 3H16',
  up: 'M7.4 10.6 11 2.8c1.8 0 2.6 1.2 2.4 2.8l-.6 3.6h6a2 2 0 0 1 2 2.4l-1.4 7a2 2 0 0 1-2 1.6H7.4ZR2.6 10.6 4.8 9.6 .8',
  down: 'M7.4 13.4 11 21.2c1.8 0 2.6-1.2 2.4-2.8l-.6-3.6h6a2 2 0 0 0 2-2.4l-1.4-7a2 2 0 0 0-2-1.6H7.4ZR2.6 3.8 4.8 9.6 .8',
  // mathematics
  sigma: '|M18 7V4H6l7 8-7 8h12v-3',
  fx: '|M4 20.4c2.4 0 3.2-1.2 3.6-3.6l1.6-9.6C9.6 4.8 10.6 3.6 12.8 3.6M5.8 10.4h7M13.6 12.8l6.4 7.6M20 12.8l-6.4 7.6',
  percent: 'O7 7 2.9O17 17 2.9|M19 5 5 19',
  triangle: 'M3.4 19.6h17.2L9 4.4Z',
  cube: 'M12 2.8l8.4 4.7v9L12 21.2 3.6 16.5v-9Z|M3.6 7.5 12 12.2l8.4-4.7M12 12.2v9',
  plus: 'O12 12 9.4|M12 7.4v9.2M7.4 12h9.2',
  minus: 'O12 12 9.4|M7.4 12h9.2',
  planet: 'O12 12 5.6|M6.5 13.2c-2.9 1.9-4.6 3.6-4.1 4.5.8 1.4 6.4-.6 12.4-4.1s9.8-7.2 9-8.6c-.5-.9-2.9-.5-6.1.8|O10.4 10.2 .9',
};

export const PICTOGRAMS = Object.freeze(Object.keys(SHAPES));
const drawn = new Map();
const full = d => d.replace(/O([\d.]+) ([\d.]+) ([\d.]+)/g, (_, x, y, r) => `M${x} ${Number((y - r).toFixed(2))}a${r} ${r} 0 1 0 .01 0Z`)
  .replace(/R([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)/g, (_, x, y, w, h, r) => {
    const a = Number((w - 2 * r).toFixed(2)), b = Number((h - 2 * r).toFixed(2));
    return `M${Number((Number(x) + Number(r)).toFixed(2))} ${y}h${a}a${r} ${r} 0 0 1 ${r} ${r}v${b}a${r} ${r} 0 0 1-${r} ${r}h-${a}a${r} ${r} 0 0 1-${r}-${r}v-${b}a${r} ${r} 0 0 1 ${r}-${r}Z`;
  });
/** [soft body, lines, solid parts] as path data. */
export function shapeOf(name) {
  if (!drawn.has(name)) drawn.set(name, (SHAPES[name] || '').split('|').map(full));
  return drawn.get(name);
}

/* ------------------------------------------------------------------ words */
/**
 * Which words show which drawing. `=word` counts only as the whole label,
 * because inside a longer one it usually means something else; `_` is a space.
 */
const WORDS = {
  user: '用户 顾客 客户 个人 读者 作者 病人 患者 公民 居民 居住者 行人 司机 乘客 参与者 消费者 买家 买方 卖家 卖方 申请人 管理员 自己 =我 =你 =人 =他 =她 user customer person people reader author patient citizen driver passenger admin buyer seller consumer applicant 馆员 店员 服务员 收银员 操作员 工程师 研究员 主持人 客服 clerk waiter cashier engineer librarian',
  users: '团队 小组 人群 群众 大众 人口 社会 家人 同学 同学们 朋友 用户群 民众 员工 职员 成员 部落 team group crowd society population friends staff members community family 用户们',
  board: '老师 教师 导师 讲师 教授 课堂 授课 上课 讲课 黑板 teacher tutor instructor professor lecture classroom',
  robot: '机器人 智能体 人工智能 大模型 语言模型 助手 机器学习 robot agent ai llm chatbot assistant machine_learning',
  brain: '大脑 脑子 记忆 思考 思维 认知 神经元 心理 意识 长期记忆 短期记忆 工作记忆 深度学习 神经网络 智力 brain memory think thinking mind cognition neuron neural_network deep_learning psychology 下丘脑 神经 中枢神经 神经系统 大脑皮层 hypothalamus nerve nervous_system',
  eye: '眼睛 观察 视觉 查看 看见 阅读理解 视网膜 可见 预览 eye observe observation vision watch preview retina look 现象 phenomenon 晶状体 角膜 瞳孔 lens',
  ear: '耳朵 听力 听讲 倾听 听觉 听众 ear listen listening hearing audience',
  hand: '手动 手指 触摸 举手 动手 手势 hand touch manual gesture',
  heart: '心脏 心跳 心房 心室 左心室 右心室 左心房 右心房 健康 爱心 情感 heart health heartbeat ventricle atrium love 血管 毛细血管 动脉 静脉 血液循环 体循环 肺循环 artery vein circulation 全身 归属 归属与爱 爱情 友情 亲情 belonging =爱',
  lungs: '肺部 肺泡 呼吸 吸气 呼气 呼吸作用 细胞呼吸 lungs lung breathe breathing respiration',
  stomach: '胃部 胃酸 消化 消化系统 小肠 大肠 肠道 =胃 stomach digest digestion intestine',
  bone: '骨骼 骨头 关节 骨架 bone skeleton joint',
  pill: '药物 药品 吃药 服药 用药 抗生素 胶囊 medicine drug pill antibiotic antibiotics',
  syringe: '疫苗 注射 打针 接种 胰岛素 vaccine injection vaccination inject insulin',
  medical: '医院 医疗 急救 治疗 诊所 hospital clinic treatment medical first_aid',
  smile: '开心 快乐 高兴 满意 幸福 喜欢 happy happiness satisfied satisfaction joy',
  sad: '难过 悲伤 失望 不满 焦虑 沮丧 sad disappointed anxiety stress unhappy 心理压力',
  run: '跑步 锻炼 逃跑 冲刺 行动 动能 跑动 健身 动作电位 running exercise sprint kinetic_energy workout action =运动 体育运动 运动员 肌肉 肌肉收缩 muscle athlete 步行 走路 散步 walk walking',
  book: '书本 书籍 课本 教材 阅读 读书 理论 词典 字典 课文 学习 预习 自学 知识 课程 教科书 图书 故事 小说 book textbook reading read theory dictionary study learn learning lesson knowledge story novel course 书库 图书馆 library bookshelf 看书',
  pencil: '写作 书写 作文 练习 习题 做题 草稿 起草 编辑 修改 签名 签字 填写 记录 注册 手写 创作 作业 订正 write writing edit editing draft practice exercise_book homework sign signature register revise note_down 批改 记笔记',
  bulb: '想法 灵感 理解 主意 创意 发现 启发 顿悟 点子 灯泡 电灯 创新 洞察 灯光 idea insight understand understanding inspiration discover discovery lamp light_bulb innovation creativity 假设 猜测 推测 假说 hypothesis assumption assume guess =灯',
  question: '问题 提问 疑问 为什么 原因 猜想 未知 质疑 困惑 设问 question ask why cause reason unknown doubt problem 难题 疑难 提出问题',
  target: '目标 目的 靶子 专注 命中 焦点 精准 重点 核心 target goal aim focus objective hit core',
  check: '成功 正确 通过 完成 确认 验证 检查 检验 达标 合格 测试 证明 满足 校验 核对 审核 批准 同意 success correct pass passed complete completed done confirm confirmed verify verified check valid approve approved approval test tests prove proof accept accepted 有效 解决了 完毕',
  cross: '失败 错误 拒绝 否定 取消 禁止 无效 不合格 错题 驳回 淘汰 失效 报错 failure failed fail wrong reject rejected deny denied cancel cancelled invalid error incorrect refuse',
  flag: '结论 里程碑 终点 目的地 结果 成果 成就 国家 民族 独立 conclusion milestone finish result outcome achievement nation country independence',
  search: '搜索 查询 查找 检索 寻找 调查 分析 诊断 研究 侦查 检测 查阅 查表 扫描 识别 审查 研读 search query find lookup investigate investigation analyze analyse analysis diagnose diagnosis research detect detection inspect scan identify explore',
  bars: '统计 数据 柱状图 图表 指标 排名 排序 报表 统计图 评分 成绩 分数 得分 数据集 statistics chart metrics ranking sort sorting report score data dataset grade grades results_chart',
  rise: '增长 上升 上涨 提高 提升 增加 通货膨胀 通胀 投资 盈利 发展 扩张 加速 加速度 时间复杂度 进步 优化 升高 growth increase rise grow inflation investment expansion acceleration progress improve improvement optimize optimization boom higher',
  fall: '下降 下跌 减少 降低 衰退 亏损 遗忘 衰减 通货紧缩 萧条 减速 缩减 梯度下降 损失 decline decrease drop_off recession loss forget forgetting decay fall deflation depression reduce reduction gradient_descent lower',
  calculator: '计算 计算器 运算 求和 算术 核算 估算 预算 计数 累加 calculate calculation compute computation calculator arithmetic budget estimate count counting',
  ruler: '测量 长度 尺寸 尺子 距离 度量 刻度 高度 宽度 measure measurement length distance ruler size height width',
  compasses: '几何 作图 圆规 绘图 制图 设计 geometry design blueprint',
  cap: '学生 毕业 学位 大学生 学者 本科 博士 高考 学历 student students graduate graduation degree scholar',
  school: '学校 大学 中学 小学 校园 学院 教育 school university college campus education',
  medal: '奖章 荣誉 第一名 冠军 金牌 奖牌 medal honor honour champion 尊重 esteem',
  trophy: '奖杯 胜利 获胜 比赛 竞赛 奖励 赢得 夺冠 trophy victory win winner competition contest reward prize',
  clock: '时间 时钟 小时 分钟 定时 准时 时刻 延迟 截止 实时 周期 时长 =秒 clock time hour minute timer delay deadline duration schedule_time period',
  calendar: '日期 日历 计划 日程 安排 每天 每周 每月 星期 月份 年份 预约 节日 排期 calendar date plan planning schedule daily weekly monthly appointment day week month',
  hourglass: '等待 超时 阻塞 倒计时 排队 耐心 挂起 wait waiting timeout countdown pending blocked suspend',
  loop: '循环 重复 重试 复习 迭代 刷新 更新 再来 反复 轮询 周而复始 回到 同步 重启 恢复 训练 转换 loop repeat retry review iterate iteration refresh update cycle again sync restart resume training poll convert conversion 回归 复述 retell',
  notes: '笔记 日志 备忘 清单本 手册 记事 总结 归纳 摘要 小结 复盘 notes notebook log logs summary summarize summarise journal',
  speech: '讲解 说话 语言 口语 解释 表达 演讲 对话框 评论 提示词 提示 回答 发言 台词 描述 陈述 speak speaking speech language explain explanation express comment prompt answer reply_text describe description talk 讲故事 自我介绍',
  chat: '讨论 聊天 对话 交流 沟通 反馈 会话 消息 问答 辩论 访谈 微信 社交 discuss discussion chat conversation communicate communication feedback message messages dialog dialogue debate interview',
  puzzle: '模块 组件 插件 拼图 组合 组装 装配 整合 集成 匹配 module component plugin puzzle combine assemble assembly integrate integration extension',
  scroll: '历史 诗歌 古诗 圣旨 法令 宪法 条约 文献 卷轴 宣言 诏书 诗词 朝代 古代 史料 典籍 history poem poetry constitution treaty decree declaration ancient dynasty law_text',
  palette: '颜色 美术 艺术 绘画 画画 调色 渲染 配色 风格 color colour art paint painting palette render rendering style',
  music: '音乐 歌曲 旋律 乐曲 音符 和弦 节奏 music song melody note_music chord rhythm tune',
  mic: '麦克风 录音 唱歌 播客 语音 朗读 配音 microphone record recording sing singing podcast voice',
  headphones: '耳机 音频 听歌 headphones audio earphone',
  camera: '相机 拍照 摄影 照片 图片 图像 快照 截图 摄像头 camera photo photograph picture image snapshot screenshot',
  film: '电影 视频 影片 动画 录像 短片 播放视频 film movie video animation cinema',
  newspaper: '新闻 报纸 媒体 报道 文章 杂志 news newspaper media article magazine press blog',
  megaphone: '广告 宣传 通知 广播 发布会 营销 公告 呼吁 号召 推广 advertise advertising advertisement announce announcement broadcast marketing promotion propaganda',
  dice: '概率 随机 骰子 抽样 掷骰子 运气 风险 不确定 抽签 蒙特卡洛 probability random dice sampling sample risk chance luck gamble uncertainty monte_carlo',
  game: '游戏 玩家 手柄 娱乐 电竞 game player gaming entertainment play_game',
  server: '服务器 后端 主机 集群 节点服务器 服务端 网关 源站 server backend host cluster gateway',
  database: '数据库 数据仓库 存储 持久化 数据湖 主库 从库 database db storage mysql postgres warehouse_data redis persist persistence repository',
  browser: '浏览器 网页 页面 网站 界面 前端 窗口 主页 网址 应用程序 渲染页面 输入网址 browser webpage web_page page website frontend ui window homepage web_app interface url',
  phone: '手机 电话 移动端 短信 拨打 智能手机 phone mobile smartphone call sms cellphone app',
  laptop: '电脑 计算机 客户端 笔记本电脑 终端设备 苹果公司 设备 laptop computer client pc device desktop workstation',
  cloud: '云朵 云层 云计算 云端 形成云 乌云 成云 凝结 云服务 =云 cloud clouds condensation condense',
  chip: '芯片 处理器 内存 硬件 寄存器 显卡 缓存 运行内存 空间复杂度 单片机 电路板 半导体 主存 chip cpu gpu processor hardware ram cache semiconductor',
  disk: '硬盘 磁盘 保存 备份 存盘 归档 光盘 disk hard_drive save backup archive ssd',
  network: '网络 组织 局域网 拓扑 层级 结构 架构 系统 组织架构 决策树 二叉树 网络层 network organization organisation topology hierarchy structure architecture system lan binary_tree decision_tree search_tree syntax_tree parse_tree family_tree data_structure',
  lock: '加锁 加密 锁定 保密 上锁 隐私 封锁 互斥 冻结 安全锁 lock locked encrypt encryption privacy secure secret mutex freeze',
  key: '钥匙 密钥 密码 解锁 解密 令牌 凭证 登录 公钥 私钥 主键 口令 权限 =key password token credential credentials login log_in sign_in decrypt decryption unlock private_key public_key api_key permission secret_key primary_key',
  code: '代码 编程 程序 编译 源码 脚本 语法 编码 解析 源代码 函数体 程序员 指令 html css javascript python code coding program programming compile compiler source script parse parser syntax instruction developer',
  bug: '调试 虫子 昆虫 害虫 漏洞 甲虫 瓢虫 蚂蚁 蚱蜢 蝗虫 蜘蛛 缺陷 bug debug debugging insect beetle vulnerability ant grasshopper spider defect pest =虫 =蚁 =蝉 =蜂 蜜蜂 蚊子 bee mosquito',
  gear: '处理 机器 机制 引擎 齿轮 加工 机械 自动化 操作 流程 工程 执行 构建 process processing machine mechanism engine gear operate operation automation engineering execute execution build workflow worker',
  sliders: '设置 配置 参数 调节 调整 选项 控制 学习率 超参数 微调 setting settings config configuration configure parameter parameters adjust adjustment option options control tuning',
  file: '文件 文档 合同 表单 报告 论文 简历 申请书 文本 协议书 证明书 申请 试卷 file document contract form paper text application 填表 填写表单',
  folder: '文件夹 目录 分类 归类 档案 资料 资源 整理 folder directory category categorize classify classification organize archive_folder resource resources materials',
  mail: '邮件 邮箱 信件 电子邮件 收信 寄信 邮寄 信封 报文 数据包 投递 mail email letter inbox envelope packet datagram',
  bell: '提醒 闹钟 铃声 告警 警报 报警 门铃 预警 bell remind reminder alarm notification notify alert_bell 事件 event',
  funnel: '过滤 筛选 过滤器 漏斗 选择 甄别 去重 提取 自然选择 filter select selection funnel screening extract extraction natural_selection',
  inward: '输入 下载 读取 加载 接收 导入 获取 进入 安装 收到 吸收 采集 接收方 录入 收集 引入 响应 input download load receive import fetch get enter install collect absorb intake read_in response ingest',
  outward: '输出 上传 导出 返回 发布 退出 提交 释放 推送 排出 离开 返回值 return output upload export publish exit submit release push emit send_out leave release_out',
  send: '发送 请求 传递 传输 发出 发射 转发 派发 投放 寄出 send request transmit transfer transmission forward deliver_message dispatch launch_request',
  link: '链接 连接 关联 绑定 联系 链表 建立连接 引用 握手连接 link connect connection bind bond reference join relation chain 区块链 blockchain',
  branch: '分支 版本 版本控制 分支管理 =git branch version versioning git fork_branch commit',
  box: '包裹 盒子 库存 仓库 商品 产品 打包 物品 货物 变量 容器 收货 物资 对象 箱子 封装 容器化 package box inventory warehouse product goods item items container object parcel stock variable wrap 原料 原材料 材料 包装 raw_material raw_materials material pack packaging packing',
  list: '需求 需求分析 需求文档 requirements 列表 清单 队列 步骤 目录表 大纲 任务 事项 待办 规则 顺序 提纲 list queue checklist steps outline task tasks todo rules sequence agenda backlog',
  table: '表格 数据表 矩阵 网格 工作表 电子表格 表结构 table matrix grid spreadsheet sheet',
  plug: '接口 插头 插座 接入 通电 充电 端口 适配器 plug socket port api adapter endpoint charging',
  shield: '安全 保护 防御 防火墙 抗体 免疫 防护 免疫系统 盾牌 认证 鉴权 防守 授权 免疫力 白细胞 security protect protection defense defence firewall antibody immune immunity shield authenticate authentication auth authorize authorization safe safety white_blood_cell =safety',
  terminal: '命令行 终端 控制台 命令 控制台输出 操作系统 内核 terminal console command shell cli kernel operating_system os',
  wrench: '修理 维修 工具 修复 维护 工具箱 解决 解决方案 repair tool tools fix maintain maintenance solve solution toolkit',
  hammer: '建造 工人 锤子 施工 劳动 铁匠 建设 建筑工人 打造 construct construction hammer labor labour worker_builder craft',
  trash: '删除 垃圾 清理 丢弃 废物 清除 垃圾桶 污染物 排泄 废弃 delete remove trash garbage waste discard clean cleanup drop_table pollutant',
  recycle: '回收 再利用 可再生 垃圾回收 环保 物质循环 recycle recycling reuse renewable garbage_collection sustainability',
  signal: '信号 无线 路由器 无线网络 基站 信号塔 遥控 wifi 天线 通信 signal wireless router antenna radio base_station bluetooth',
  sound: '声音 音量 喇叭 噪音 声波 扬声器 发声 音响 发音 sound volume speaker noise loudspeaker sound_wave pronunciation pronounce',
  printer: '打印 打印机 印刷 印刷术 print printer printing',
  keyboard: '键盘 打字 输入法 按键 键入 keyboard typing keypress keystroke',
  pointer: '点击 鼠标 光标 指针 单击 选中 点选 click cursor pointer mouse_click tap',
  badge: '身份证 证件 会员 资格 证书 身份 工牌 执照 名片 角色 id_card membership license licence certificate identity role profile',
  binary: '二进制 比特 编码器 字节 哈希 哈希值 数字化 机器码 哈希函数 binary bit bits byte bytes hash hashing digital machine_code',
  stack: '入栈 出栈 调用栈 层叠 堆叠 分层 叠加 图层 堆栈 =栈 stack layers layer stacking =堆',
  tag: '标签 价格标签 标记 分类标签 品牌 标注 注释 tag label brand annotate annotation mark',
  power: '开关 电源 开机 关机 启动 断电 启动机器 power_on power_off switch boot startup shutdown power_supply',
  play: '开始 播放 起点 运行 启动程序 出发 起始 play start begin run launch starting',
  stop: '结束 停止 终止 暂停 中断 完结 停机 刹车 stop end halt terminate pause interrupt brake',
  alert: '警告 异常 危险 注意 危机 冲突 故障 事故 出错 隐患 warning exception danger caution crisis conflict accident hazard attention overflow',
  swap: '交换 替换 互换 兑换 切换 双向 换位 转移 贸易 交易 swap exchange replace switch_over trade trading transaction substitute alternate',
  fork: '判断 决策 岔路 选择题 条件 路由 如果 分叉 判定 决定 拆分 分解 分裂 分割 拆解 分发 二选一 decide decision if condition split divide division decompose routing distribute choose choice partition mitosis 负载均衡 负载均衡器 load_balancer balancer 选取',
  merge: '合并 汇总 汇合 聚合 融合 归并 汇聚 汇集 综合 merge aggregate aggregation gather unite fusion consolidate converge synthesis',
  scissors: '剪切 裁剪 剪刀 剪枝 切割 剪断 截取 切片 cut scissors trim prune pruning crop slice slicing',
  flask: '实验 化学 反应 溶液 试管 试剂 化学反应 烧杯 催化剂 酸碱 混合 实验室 滴定 反应物 生成物 产物 催化 experiment chemistry reaction solution_chemical test_tube reagent beaker catalyst lab laboratory mix mixture reactant reactants products titration acid base_chemical',
  atom: '原子 原子核 质子 中子 电子 核能 物理 量子 核反应 核裂变 核聚变 atom nucleus proton neutron electron nuclear physics quantum fission nuclear_fusion 化学元素 元素周期表 periodic_table',
  molecule: '分子 蛋白质 葡萄糖 化合物 氨基酸 酶 淀粉 脂肪 水分子 激素 有机物 糖类 多肽 营养物质 脂质 糖原 丙酮酸 乳酸 =糖 molecule protein glucose compound amino_acid enzyme starch lipid hormone sugar polymer peptide nutrient nutrients atp nadph pyruvate',
  magnet: '磁铁 磁场 磁力 电磁铁 磁极 吸引 电磁感应 magnet magnetic magnetism electromagnet attract attraction',
  bolt: '电能 电流 闪电 能量 雷电 电力 发电 触发 电击 放电 刺激 激活 电压 用电 electric electricity electrical lightning energy trigger voltage activate activation stimulus spark',
  battery: '电池 蓄电池 电量 储能 充电宝 正极 负极 battery recharge batteries cathode anode',
  thermometer: '温度 发烧 体温 气温 温度计 高温 低温 升温 降温 恒温 fever temperature thermometer heat_level warming 散热 产热',
  flame: '火焰 燃烧 加热 点火 火灾 热量 热能 高炉 起火 烧毁 炎症 沸腾 燃料 化石燃料 煤炭 石油 =火 fire flame burn burning combustion heat heating ignite ignition fuel oil coal fossil_fuels boil boiling inflammation',
  snow: '下雪 雪花 冰冻 结冰 冷却 冬天 冬季 冰川 冰块 凝固 冻结成冰 寒冷 制冷 =雪 =冰 =冬 snow ice freezing cool cooling winter glacier frozen cold solidify',
  drop: '水滴 液体 血液 水分 海水 蒸馏水 水源 洗手 流血 地下水 淡水 饮水 泪水 液态 浇水 吸水 融化 熔化 =水 =血 water liquid blood droplet groundwater freshwater melt melting wash rinse =drop 出汗 排汗 汗液',
  rain: '下雨 降雨 降水 雨水 暴雨 雨天 阴雨 =雨 rain rainfall precipitation rainy storm',
  steam: '蒸发 水蒸气 蒸汽 汽化 气态 冒烟 蒸腾 沸水 蒸腾作用 蒸馏 steam evaporate evaporation vapor vapour water_vapor transpiration distillation gas_state',
  sun: '太阳 阳光 日照 光照 光能 太阳能 夏天 夏季 白天 晴天 日出 太阳光 光线 正午 =夏 =日 =晴 sun sunlight sunshine solar daylight summer sunny sunrise noon =light =光 早上 早晨',
  moon: '月亮 月球 夜晚 睡眠 晚上 睡觉 休息 夜间 黑夜 月相 睡前 =月 =夜 moon night sleep sleeping lunar evening asleep',
  star: '星星 恒星 星座 收藏 明星 评价 好评 星系 银河 红巨星 白矮星 主序星 超新星 star stars constellation favorite rating galaxy supernova red_giant white_dwarf 自我实现 self-actualisation self_actualisation',
  earth: '地球 世界 全球 全球化 国际 环境 域名 自然 地理 生态 地壳 互联网 域名解析 dns earth world global globe globalization international environment domain nature geography ecosystem internet biosphere =dns',
  planet: '行星 水星 金星 火星 木星 土星 天王星 海王星 冥王星 小行星 planet planets mercury venus mars jupiter saturn uranus neptune pluto',
  rocket: '火箭 升空 上线 部署 太空 航天 宇航员 推出 太空船 rocket deploy deployment space_mission astronaut ship_it spacecraft space',
  telescope: '望远镜 天文 天文学 观测 telescope astronomy astronomer',
  microscope: '显微镜 生物学 微生物 化验 细菌 微观 microscope biology microbe bacteria microbiology lab_test',
  dna: '基因 遗传 染色体 突变 基因组 核酸 双螺旋 转录 复制基因 变异 遗传信息 信使 dna rna mrna gene genes genetic genetics chromosome mutation genome transcription variation heredity inheritance 基因表达 gene_expression',
  cell: '细胞 细胞核 细胞膜 红细胞 细胞质 线粒体 叶绿体 核糖体 受精卵 干细胞 cell nucleus_cell mitochondria mitochondrion chloroplast ribosome cell_membrane cytoplasm stem_cell',
  virus: '病毒 感染 传染 病原体 流感 疫情 瘟疫 传染病 恶意软件 抗原 virus infection infect pathogen flu epidemic pandemic malware antigen disease plague',
  egg: '鸡蛋 虫卵 受精 产卵 =卵 =蛋 egg eggs lay_eggs',
  worm: '幼虫 毛虫 蚯蚓 毛毛虫 寄生虫 worm larva caterpillar parasite earthworm silkworm 蚕',
  butterfly: '蝴蝶 成虫 飞蛾 羽化 butterfly moth adult_insect',
  leaf: '叶子 叶片 光合作用 树叶 秋天 秋季 落叶 光反应 暗反应 叶绿素 茶叶 =叶 =秋 leaf leaves photosynthesis autumn chlorophyll light_reaction calvin_cycle',
  tree: '大树 树木 森林 树林 树苗 植树 果树 乔木 木材 热带雨林 tree forest trees wood woodland rainforest timber =树 =木',
  flower: '开花 花朵 花园 授粉 春天 春季 花粉 传粉 花瓣 绽放 =花 =春 flower blossom bloom garden pollination spring_season pollen petal =花朵',
  sprout: '发芽 幼苗 植物 种子 萌发 生长 播种 成长 种植 秧苗 生产者 栽培 plant plants sprout seedling seed seeds germination germinate sow producer grow_plant crop_start cultivate 种下',
  grass: '草地 青草 草原 水草 杂草 牧草 小草 =草 grass grassland weed meadow lawn algae 藻类 浮游植物',
  fish: '小鱼 大鱼 鱼类 捕鱼 金鱼 鲨鱼 浮游动物 渔业 =鱼 =虾 fish fishes shark fishing salmon tuna zooplankton =蟹 =贝',
  bird: '小鸟 鸟类 老鹰 飞鸟 鸽子 猫头鹰 企鹅 麻雀 燕子 母鸡 猎鹰 =鸟 =鹰 =鸡 =鸭 bird birds eagle hawk owl pigeon penguin sparrow chicken hen duck swallow 小鸡 公鸡',
  rabbit: '兔子 野兔 白兔 食草动物 初级消费者 =兔 rabbit hare bunny herbivore primary_consumer',
  snake: '毒蛇 蟒蛇 爬行动物 =蛇 snake reptile lizard python_snake serpent',
  cat: '小猫 猫咪 家猫 =猫 cat cats kitten kitty',
  dog: '小狗 狗狗 家犬 猎犬 =狗 =犬 dog dogs puppy',
  paw: '动物 宠物 狐狸 老虎 狮子 猎豹 哺乳动物 捕食者 食肉动物 大熊猫 野生动物 =狼 =熊 =虎 =狮 =鼠 =牛 =羊 =马 animal animals pet fox wolf tiger lion mammal predator carnivore bear cow sheep horse deer wildlife secondary_consumer mouse_animal =狐 =猪 =象 =鹿 =猴 =豹 =鼠类 =蛙 青蛙 老鼠 田鼠 松鼠 浣熊 大象 猴子 frog mice rat elephant monkey',
  wave: '海洋 大海 河流 江河 湖泊 海浪 潮汐 溪流 波浪 洪水 径流 地表径流 水流 汇流 长江 黄河 水库 流入大海 =海 =河 =湖 =江 ocean sea river lake wave waves tide flood runoff water_flow coast =stream 地下径流',
  sine: '波动 振动 频率 光波 电磁波 正弦 振荡 波长 地震 地震波 震动 模拟信号 vibration vibrate frequency oscillation oscillate wavelength sine electromagnetic_wave earthquake seismic amplitude analog',
  mountain: '高山 山脉 登山 山峰 山坡 高原 攀登 山地 势能 =山 mountain mountains hill climb climbing peak highland plateau potential_energy summit',
  volcano: '火山 岩浆 火山喷发 熔岩 喷发 地幔 volcano magma lava eruption erupt mantle volcanic',
  wind: '刮风 大风 风力 气流 季风 台风 微风 空气 风能 大气 通风 =风 wind breeze typhoon monsoon airflow hurricane air atmosphere wind_power',
  rock: '岩石 石头 沉积岩 变质岩 岩浆岩 风化 矿石 地层 沉积物 石器 沉积 侵蚀 陨石 rock rocks stone sediment sedimentary metamorphic igneous weathering ore erosion meteorite asteroid mineral minerals limestone =石 =土 土壤 soil',
  crystal: '晶体 钻石 宝石 矿物 结晶 水晶 晶格 盐晶 crystal diamond gem crystallize crystallization quartz',
  bubbles: '氧气 二氧化碳 气泡 气体 氢气 氮气 泡沫 臭氧 甲烷 温室气体 oxygen carbon_dioxide co2 co₂ o2 o₂ bubble bubbles gas hydrogen nitrogen ozone methane foam greenhouse_gas',
  balance: '比较 公平 法律 平衡 法院 正义 权衡 天平 对比 审判 均衡 司法 法官 守恒 裁决 民主 compare comparison justice law fair fairness balance court trial equilibrium judge judicial weigh conservation democracy equality',
  weight: '质量 重量 重力 砝码 称重 负担 权重 负载 mass weight gravity burden heavy',
  gauge: '速度 性能 监控 效率 压力表 仪表盘 测速 限速 压强 提速 speed performance monitor monitoring efficiency dashboard gauge velocity pressure throughput benchmark =压力 评估 考核 evaluate evaluation assess assessment 血压',
  car: '汽车 开车 驾驶 小车 出租车 自动驾驶 轿车 =车 car drive driving vehicle taxi automobile',
  train: '火车 地铁 高铁 列车 铁路 =train railway subway metro railroad locomotive 有轨电车',
  plane: '飞机 航班 飞行 起飞 旅行 机场 降落 航空 出国 =plane airplane aircraft flight fly flying airport travel aviation takeoff trip',
  ship: '轮船 船只 航海 港口 海运 出海 航行 船舶 舰队 新航路 =船 =ship boat sail sailing port_city harbor harbour navy vessel voyage maritime shipping_line',
  truck: '运输 物流 配送 发货 快递 卡车 送货 货车 搬运 转运 运送 truck transport transportation logistics delivery deliver shipping courier shipment freight',
  bike: '自行车 骑车 骑行 单车 bike bicycle cycling ride',
  traffic: '红绿灯 交通 交通灯 信号灯 路口 车流 traffic traffic_light crossroads intersection',
  ball: '足球 篮球 皮球 球赛 体育 球员 踢球 抛球 投篮 =球 ball football soccer basketball sport sports throw kick',
  coins: '货币 价格 成本 利润 收入 工资 资金 金钱 付款金额 费用 硬币 退款 花费 财富 赚钱 资本 财政 钱包 销售额 定价 薪水 奖金 支出 营收 成交 =钱 money price cost costs profit income salary wage wages fund funds coin coins fee refund revenue wealth capital finance pricing cash expense spending bitcoin currency =价格',
  bank: '银行 贷款 存款 博物馆 国库 央行 中央银行 金融 储蓄 借贷 bank loan deposit museum treasury central_bank savings mortgage lending credit_bank',
  card: '付款 支付 信用卡 银行卡 刷卡 结账 付费 转账 pay payment credit_card debit_card checkout billing pay_bill',
  cocoon: '=蛹 =茧 蛹期 化蛹 结茧 蚕茧 破茧 pupa cocoon chrysalis',
  cart: '购物车 购物 购买 下单 采购 消费 超市 加入购物车 买东西 cart shopping purchase buy order_online demand consumption supermarket add_to_cart consume',
  shop: '商店 商家 店铺 市场 零售 开店 店主 门店 商场 供应商 集市 shop store merchant market retail retailer vendor supplier marketplace',
  factory: '工厂 生产 制造 工业 工业革命 工业化 厂商 流水线 供给 企业生产 产业 炼钢 量产 factory manufacture manufacturing industry industrial industrial_revolution industrialization supply production produce mass_production',
  building: '公司 企业 政府 大楼 城市 办公室 机构 部门 总部 写字楼 都市 城市化 国会 议会 旅馆 company enterprise government building city office institution department headquarters corporation parliament congress urban urbanization hotel firm agency',
  house: '家庭 房子 住房 房屋 回家 村庄 居家 房租 房价 住宅 农村 房产 =家 house home household housing village rent real_estate homestead',
  receipt: '订单 发票 账单 收据 税收 纳税 小票 税务 交税 对账 订单创建 order orders invoice bill receipt tax taxes taxation',
  handshake: '合作 协商 谈判 握手 协议 联盟 签约 约定 成交握手 和平 三次握手 结盟 伙伴 cooperation cooperate negotiate negotiation handshake agreement alliance peace partner partnership deal protocol tcp tcp_连接',
  crown: '国王 皇帝 君主 王朝 王后 贵族 帝国 君主制 女王 皇权 统治者 封建 =王 king emperor monarch monarchy queen empire noble nobility crown feudal lord throne',
  swords: '战争 战斗 军队 士兵 战役 起义 革命 攻击 骑士 武器 竞争 侵略 入侵 对抗 内战 敌人 骑兵 warfare war battle army soldier soldiers military revolution attack knight weapon compete rebellion invasion civil_war enemy fight uprising',
  castle: '城堡 要塞 长城 城墙 护城河 堡垒 宫殿 皇宫 castle fortress wall_city palace fort',
  vote: '投票 选举 选票 表决 公投 民意 选民 vote voting election ballot poll_vote referendum voter voters',
  pin: '地点 位置 定位 坐标 站点 地址 停靠站 城镇 现场 location position place address site locate coordinate station',
  map: '地图 路线 领土 版图 地形 路径 规划路线 疆域 地区 map route territory terrain path region area_map',
  compass: '方向 导航 指南针 探索 方位 策略 指导 战略 航线 罗盘 direction navigate navigation compass strategy guide guidance orientation',
  wheat: '粮食 小麦 农业 农民 水稻 收获 谷物 农作物 玉米 庄稼 农田 稻谷 耕地 farm farmer farming wheat grain harvest agriculture crops rice corn field_crop =麦 =米 =稻',
  apple: '苹果 水果 食物 果实 蔬菜 饮食 营养 有机食物 apple fruit food vegetable nutrition diet =果 =瓜',
  cup: '咖啡 茶水 喝茶 饮料 喝水 奶茶 牛奶 泡茶 下午茶 =茶 =酒 coffee tea drink beverage milk juice',
  pot: '做饭 烹饪 煮熟 炖煮 厨房 炒菜 煮水 烧水 炖汤 下锅 cook cooking kitchen simmer stew cook_pasta 厨师 后厨 chef cook_order 备菜',
  bowl: '米饭 面条 吃饭 早餐 午餐 晚餐 汤水 搅拌 装盘 沙拉 一碗 =饭 =汤 =面 eat eating meal breakfast lunch dinner soup noodles stir serve salad pasta 点单 上菜 出菜 菜品 菜单 menu dish 早饭 午饭 晚饭',
  bread: '面包 面粉 蛋糕 烘焙 饼干 烘烤 面团 揉面 bread flour cake bake baking dough toast cookie knead oven 生理 生理需求 physiological',
  banana: '香蕉 banana bananas',
  orange: '橙子 橘子 柠檬 柚子 =橙 orange oranges lemon tangerine',
  grapes: '葡萄 葡萄酒 蓝莓 草莓 grape grapes wine berries',
  bus: '公交 公交车 巴士 客车 校车 大巴 bus buses coach shuttle',
  gift: '礼物 礼品 赠送 优惠 福利 惊喜 gift bonus coupon donate surprise donation',
  ticket: '门票 车票 票据 彩票 工单 机票 电影票 ticket coupon_ticket lottery boarding_pass',
  umbrella: '雨伞 保险 遮阳 理赔 umbrella insurance policy_insurance shelter',
  stethoscope: '医生 看病 体检 护士 问诊 听诊器 就诊 doctor nurse stethoscope checkup physician',
  up: '点赞 支持 赞成 优点 优势 好处 推荐 正面 support agree pros advantage advantages benefit benefits recommend recommendation strength strengths =like',
  down: '反对 缺点 劣势 坏处 差评 负面 弱点 dislike oppose disagree cons disadvantage disadvantages weakness weaknesses drawback',
  sigma: '总和 级数 数列 累积 sum summation series total',
  fx: '函数 公式 方程 数学 映射 表达式 代数 微积分 导数 积分 定理 激活函数 目标函数 损失函数 function formula equation math mathematics expression algebra calculus derivative integral theorem mapping',
  percent: '百分比 折扣 利率 利息 占比 比例 税率 打折 汇率 percent percentage discount interest interest_rate ratio proportion rate exchange_rate',
  triangle: '三角形 三角 勾股定理 图形 形状 triangle trigonometry shape pythagorean pythagoras',
  cube: '立方体 体积 模型 空间 立体 方块 三维 建模 实体 cube volume_cube model modeling modelling 3d solid prism',
  plus: '加法 新增 添加 创建 新建 增添 初始化 正数 插入 加号 add addition create new initialize initialise insert plus positive_number 加上 加一 自增 increment',
  minus: '减法 减去 扣除 负数 移除 减号 subtract subtraction minus deduct negative_number 减一 自减 decrement'
};
// Longer words that only look as if they held one of the above.
const NOT_SHOWN = '水平 水准 原子性 学习率表 花样 手段 手续 心得 火候 分子分母 时间复杂 电子表 电子商务 书记 马上 苹果派 天平山 面积 海拔 力矩 部分积 反应时 行动者 分数线 函数库 数据流图 数据结构 部分和 图层表 网络流 目标值 核心素养 产品经理 课程表 问题不大 公式化 条件概率 条件语句 自然数 自然对数 自然语言 环境变量 实验班 部分分 历史版本 人口密度 世界观 完成时 进行时 过去时 将来时 比较级 最高级 名词 动词 分词 分配律 结合律 交换律 交换机'.split(' ');

const DECK = new Map(), EXACT = new Map();
let longest = 0;
for (const [name, words] of Object.entries(WORDS))
  for (const raw of words.split(' ')) {
    const whole = raw[0] === '=', word = (whole ? raw.slice(1) : raw).replace(/_/g, ' ');
    if (whole || word.length < 2) { EXACT.set(word, name); continue; }
    if (!DECK.has(word)) DECK.set(word, name);
    if (word.charCodeAt(0) > 0x2e7f) longest = Math.max(longest, word.length);
  }
for (const word of NOT_SHOWN) { DECK.set(word, DECK.get(word) ?? null); longest = Math.max(longest, word.length); }

const PLURAL = [/ies$/, 'y', /(s|x|ch|sh)es$/, '$1', /s$/, ''];
const latin = words => {
  // Two-word names first, then single words; the last one is the noun the label is about.
  for (let i = words.length - 1; i > 0; i--) {
    const pair = `${words[i - 1]} ${words[i]}`;
    if (DECK.get(pair)) return [DECK.get(pair), pair.length];
  }
  for (let i = words.length - 1; i >= 0; i--) {
    let w = words[i];
    if (DECK.get(w)) return [DECK.get(w), w.length];
    for (let k = 0; k < PLURAL.length; k += 2) {
      const one = w.replace(PLURAL[k], PLURAL[k + 1]);
      if (one !== w && DECK.get(one)) return [DECK.get(one), one.length];
    }
  }
  return null;
};
/** The drawing a label names, or '' when it names nothing that can be drawn. */
export function pictogramOf(label) {
  const text = String(label ?? '').trim().toLowerCase(), head = text.split(/[：:，,。；;]/, 1)[0].trim();
  // A sentence is about its first clause: "check the edges: empty input, repeated items".
  return (head !== text && matching(head)) || matching(text);
}

function matching(text) {
  if (!text || text.length > 60) return '';
  if (EXACT.has(text) || DECK.get(text)) return EXACT.get(text) || DECK.get(text);
  // Sums and calls in code: "2 + 3", "print(5)".
  if (/^(?:system\.out\.|console\.|fmt\.)?(?:print\w*|log|printf|echo)\(/.test(text)) return 'terminal';
  if (/^[\d\s.()]*\d\s*[-+*/×÷%^]\s*[\d\s.()+*/×÷=-]+$/.test(text)) return 'calculator';
  let best = null;
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) <= 0x2e7f) continue;
    for (let n = Math.min(longest, text.length - i); n > 1; n--) {
      const word = text.slice(i, i + n);
      if (!DECK.has(word)) continue;
      const name = DECK.get(word);
      // The longest word wins; of two equals the later one, which is the noun.
      if (name && (!best || n >= best[1])) best = [name, n];
      i += n - 1;
      break;
    }
  }
  const words = text.match(/[a-z0-9₀-₉]+/g), named = words && words.length < 8 && latin(words);
  // A name in Latin letters inside a Chinese label ("DNS 解析") is the most specific word in it.
  return (named && (!best || named[1] > 2) ? named[0] : best?.[0]) || (/^[a-z_]\w*\([^()]*\)$/.test(text) ? 'fx' : '');
}

/** Things keep the colour they have outside: water is blue, plants are green, fire is red. */
const HUES = {
  info: 'drop rain wave cloud snow wind steam fish bubbles umbrella earth ship plane user users server database browser phone laptop chip disk network terminal signal mail send inward outward code link inward swimming binary table plug search ear eye chat speech clock calendar map compass sine thermometer cube',
  ok: 'leaf tree sprout grass check up snake recycle shield flag rise',
  danger: 'flame heart cross alert bug virus volcano down sad medical stop fall apple',
  warn: 'planet banana orange sun bulb coins star bolt crown trophy medal wheat key bread bell egg question fork percent tag hourglass bee battery fork moon gift receipt pencil funnel',
  violet: 'grapes music brain palette atom dna butterfly game crystal robot film headphones mic dice puzzle fx sigma telescope',
  teal: 'molecule flask cell stethoscope pill syringe lungs stomach microscope merge loop swap fork sliders gauge balance worm recycle target branch stack handshake run',
  accent: 'cocoon book rocket house castle rock mountain cup bowl pot shop cart factory hammer swords scroll newspaper megaphone paw cat dog bird rabbit pin camera bone wrench school car train truck bike bus'
};
const HUE = new Map();
for (const [tone, names] of Object.entries(HUES)) for (const name of names.split(' ')) if (!HUE.has(name)) HUE.set(name, tone);
export const hueOf = name => HUE.get(name) || 'info';

/** Words that mean something else beside another label: 分子 next to 分母 is a fraction. */
const BESIDE = { 分子: '分母', 分母: '分子' };
/**
 * Drawings for all labels of one picture, or null when too few of them can be
 * shown: a picture half in drawings and half in boxes reads worse than either.
 */
export function pictogramsFor(labels, own = [], { share = 0.6, max = 26 } = {}) {
  const n = labels.length;
  if (n < 2 || n > max) return null;
  const all = labels.map((label, i) => (SHAPES[own[i]] ? own[i]
    : own[i] ? pictogramOf(own[i])
    : labels.includes(BESIDE[label]) ? '' : pictogramOf(label)));
  const hit = all.filter(Boolean), kinds = new Set(hit).size;
  if (own.some(Boolean)) return hit.length ? all : null;
  return hit.length >= Math.max(2, n * share) && kinds >= Math.min(3, Math.ceil(hit.length * 0.6)) ? all : null;
}
