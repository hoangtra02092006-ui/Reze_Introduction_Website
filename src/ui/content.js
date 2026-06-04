/**
 * content.js — single source of truth for all narrative text.
 * Edit copy here; ScrollController renders sections from this data.
 *
 * `form` drives the accent palette ("human" = cold teal, "bomb" = orange-red).
 * `align` offsets text to one side so the 3D model breathes.
 */

export const intro = {
  id: 'hero',
  form: 'human',
  title: 'REZE',
  subtitle: 'She was never just a girl.',
};

export const sections = [
  {
    id: 'human-appearance',
    form: 'human',
    label: 'I — Human',
    align: 'left',
    heading: 'The Girl at the Café',
    body:
      'Short dark hair. A calm, easy gaze. There is a softness to her that feels ' +
      'effortless — the kind of face you trust without deciding to.',
  },
  {
    id: 'human-personality',
    form: 'human',
    label: 'II — Human',
    align: 'right',
    heading: 'Warm on the Surface',
    body:
      'Curious, playful, disarmingly kind. She listens like you’re the only person ' +
      'in the room. Every gentle word is real — and every one of them is a move.',
  },
  {
    id: 'human-everyday',
    form: 'human',
    label: 'III — Human',
    align: 'left',
    heading: 'An Ordinary Life',
    body:
      'Coffee that goes cold while you talk. Easy laughter. A first kiss that tastes ' +
      'faintly of blood. For a moment, she lets herself want the ordinary life she was ' +
      'never allowed to have.',
  },
  {
    // The dramatic beat — handled specially by ScrollController (flash + model swap).
    id: 'transition',
    form: 'transition',
    align: 'center',
    text: 'Pull the cord.',
  },
  {
    id: 'bomb-power',
    form: 'bomb',
    label: 'IV — Bomb Devil',
    align: 'right',
    heading: 'The Bomb Devil',
    body:
      'Pull the cord at her throat and the girl becomes the blast. She detonates, ' +
      'dies, and is reborn from the smoke. Give her water, and she begins again.',
  },
  {
    id: 'bomb-origin',
    form: 'bomb',
    label: 'V — Bomb Devil',
    align: 'left',
    heading: 'A Weapon, Not a Girl',
    body:
      'Raised to be used. A hybrid built by a foreign power, sent to take the heart ' +
      'beating inside Denji’s chest. No real name. No home to return to.',
  },
  {
    id: 'bomb-self',
    form: 'bomb',
    label: 'VI — Bomb Devil',
    align: 'right',
    heading: 'Was Any of It Real?',
    body:
      'Somewhere between the mission and the boy, the line blurred. The smile she ' +
      'practiced and the one she couldn’t stop became impossible to tell apart — maybe ' +
      'even to her.',
  },
];

export const timeline = {
  id: 'chapter-arc',
  form: 'bomb',
  label: 'The Reze Arc',
  heading: 'Seven Beats',
  beats: [
    {
      chapter: 'Ch. 40–41 — The Meeting',
      text:
        'Denji meets Reze at a café. She calls herself a transfer student, and the two ' +
        'fall easily into each other’s orbit.',
    },
    {
      chapter: 'Ch. 42–43 — The Date',
      text:
        'A first date, a first kiss — and a bite that draws blood. The first crack in the ' +
        'ordinary girl.',
    },
    {
      chapter: 'Ch. 44–45 — The Reveal',
      text:
        'She pulls the cord. The Bomb Devil emerges and nearly kills Denji. Her mission: ' +
        'take Pochita’s heart.',
    },
    {
      chapter: 'Ch. 46–48 — The Chase',
      text:
        'A running battle across the city. She regenerates from every blast. Between the ' +
        'violence, something unspoken lingers.',
    },
    {
      chapter: 'Ch. 49–50 — Cornered',
      text:
        'Other devil hunters close in. Facing death, she is ice — and, for a heartbeat, ' +
        'hesitates.',
    },
    {
      chapter: 'Ch. 51 — The Café, Again',
      text:
        'She survives, and returns to the café to meet Denji one last time. Out of uniform. ' +
        'Just a girl, waiting.',
    },
    {
      chapter: 'Ch. 52 — Angel’s Strike',
      text:
        'Before he arrives, the Angel Devil ends her at the door. She dies without the ' +
        'reunion. Quiet. Final.',
    },
  ],
};

export const ending = {
  id: 'ending',
  form: 'bomb',
  question: 'Would you rather be a country mouse or a city mouse?',
  footer: 'Reze — Chainsaw Man',
};

// 3D model sources — raw GitHub URLs (NOT /blob/ which return HTML).
export const models = {
  human: 'https://raw.githubusercontent.com/hoangtra02092006-ui/3D-Reze-file/main/normal_reze.glb',
  bomb: 'https://raw.githubusercontent.com/hoangtra02092006-ui/3D-Reze-file/main/bomp_reze.glb',
};
