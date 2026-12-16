const eyes = `<g class="eyes" fill="#301409"><rect x="46" y="54" width="5" height="12" rx="2.5"/><rect x="66" y="54" width="5" height="12" rx="2.5"/></g>`

const characters = {
  claude: `
    <defs>
      <radialGradient id="sun" cx=".3" cy=".18" r=".85">
        <stop stop-color="#ffcf96"/><stop offset=".45" stop-color="#ff9463"/><stop offset=".85" stop-color="#f37849"/><stop offset="1" stop-color="#c54220"/>
      </radialGradient>
      <path id="rays" d="M52 39 49 17Q49 11 55 11L60 11Q65 11 64 18L63 38 76 16Q79 13 84 16L88 19Q91 22 88 26L74 43 95 33Q101 31 103 37L104 41Q106 45 100 47L80 54 104 56Q110 57 109 63L108 68Q107 72 102 71L80 66 99 81Q103 85 99 89L95 93Q92 96 88 92L71 76 80 99Q82 104 77 106L71 108Q67 109 66 104L60 81 55 104Q54 109 49 108L43 107Q38 105 40 100L48 78 30 96Q26 100 22 96L18 91Q15 87 20 84L39 69 16 74Q11 75 10 70L9 63Q9 59 14 59L37 57 15 48Q10 46 12 41L15 35Q17 32 22 34L43 45 27 28Q24 24 28 20L33 17Q37 14 40 19Z"/>
    </defs>
    <g class="spin">
      <use href="#rays" y="3" fill="#b94422"/>
      <use href="#rays" fill="url(#sun)" stroke="#ffb382" stroke-width=".6"/>
    </g>
    ${eyes}
    <path d="M55 68q4 4 8 0" fill="none" stroke="#471b0e" stroke-width="2.3" stroke-linecap="round"/>
    <g fill="#ffd7b8"><path d="m98 9 2.5 6.5L107 18l-6.5 2.5L98 27l-2.5-6.5L89 18l6.5-2.5Z"/><circle cx="14" cy="87" r="2.5"/></g>`,
  codex: `
    <defs>
      <linearGradient id="shell" x2=".3" y2="1"><stop stop-color="#e0fbff"/><stop offset=".26" stop-color="#87deff"/><stop offset=".57" stop-color="#45acff"/><stop offset="1" stop-color="#1862dd"/></linearGradient>
      <linearGradient id="visor" x2=".15" y2="1"><stop stop-color="#30559f"/><stop offset=".4" stop-color="#0a2046"/><stop offset="1" stop-color="#061632"/></linearGradient>
    </defs>
    <g transform="rotate(-7 60 62)">
      <path d="M59 32V18" stroke="#67bcff" stroke-width="4"/>
      <circle cx="59" cy="15" r="6" fill="url(#shell)"/>
      <rect x="7" y="50" width="106" height="31" rx="12" fill="url(#shell)"/>
      <rect x="16" y="27" width="88" height="72" rx="29" fill="url(#shell)" stroke="#99dfff"/>
      <rect x="23" y="38" width="71" height="50" rx="20" fill="url(#visor)" stroke="#a4eaff" stroke-width="1.8"/>
      <g class="eyes" fill="none" stroke="#82efff" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="m42 55 9 8-9 8"/><path class="caret" d="M62 71h12"/>
      </g>
      <path d="M37 32q14-5 40-1" stroke="#fff" stroke-opacity=".67" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    </g>
    <g fill="#9ddfff"><path d="m96 13 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/><circle cx="18" cy="30" r="2"/></g>`,
  grok: `
    <defs>
      <radialGradient id="planet" cx=".32" cy=".22" r=".8">
        <stop stop-color="#737782"/><stop offset=".24" stop-color="#343844"/><stop offset=".6" stop-color="#080b14"/><stop offset=".88" stop-color="#020308"/><stop offset="1" stop-color="#636a79"/>
      </radialGradient>
    </defs>
    <g transform="rotate(-32 60 60)">
      <ellipse cx="60" cy="60" rx="60" ry="15" fill="none" stroke="#ccd4e9" stroke-width="2.5"/>
      <circle cx="60" cy="60" r="39" fill="url(#planet)" stroke="#bac6d9"/>
      <path d="M1 58C-2 82 120 75 119 58C125 85 -6 87 1 58Z" fill="white"/>
      <path d="M37 34q14-11 31-8" stroke="#fff" stroke-opacity=".7" fill="none" stroke-linecap="round" stroke-width="2"/>
    </g>
    <g class="eyes" fill="white"><rect x="41" y="49" width="6" height="13" rx="3"/><rect x="60" y="47" width="6" height="13" rx="3"/></g>
    <path fill="white" d="m91 8 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM18 35l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z"/>
`,
  railway: `
    <defs>
      <linearGradient id="train" x2=".25" y2="1"><stop stop-color="#fff"/><stop offset=".45" stop-color="#c9baff"/><stop offset="1" stop-color="#8266db"/></linearGradient>
      <linearGradient id="windscreen" x2=".3" y2="1"><stop stop-color="#483e7a"/><stop offset="1" stop-color="#171534"/></linearGradient>
    </defs>
    <g transform="rotate(7 60 60)">
      <path d="M43 86 20 109m56-23 23 23M34 99h52M28 106h63" stroke="#b4a0f5" stroke-width="4" stroke-linecap="round"/>
      <rect x="42" y="10" width="36" height="13" rx="6" fill="#a798dc"/>
      <rect x="20" y="15" width="80" height="79" rx="23" fill="url(#train)" stroke="#edeaff" stroke-width="1.6"/>
      <rect x="28" y="28" width="64" height="41" rx="14" fill="url(#windscreen)" stroke="#fff" stroke-width="2"/>
      <path d="m35 52 16-19h10L36 61Z" fill="#fff" opacity=".09"/>
      <g class="eyes" fill="#e5dfff"><rect x="46" y="41" width="6" height="14" rx="3"/><rect x="68" y="41" width="6" height="14" rx="3"/></g>
      <path d="M52 80h16" stroke="#58419d" stroke-width="4" stroke-linecap="round"/>
      <g fill="#fff6cd"><circle cx="36" cy="79" r="5"/><circle cx="84" cy="79" r="5"/></g>
    </g>
    <path d="m104 11 2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM12 61l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5Z" fill="#e7dfff"/>`,
  cursor: `
    <defs>
      <linearGradient id="top" x2="1" y2=".4"><stop stop-color="#fff"/><stop offset="1" stop-color="#bca6ff"/></linearGradient>
      <linearGradient id="side" x2=".3" y2="1"><stop stop-color="#b49afa"/><stop offset="1" stop-color="#7452dd"/></linearGradient>
      <linearGradient id="front" x2=".15" y2="1"><stop stop-color="#eee8ff"/><stop offset="1" stop-color="#a185fb"/></linearGradient>
    </defs>
    <g stroke-linejoin="round" stroke="#d3c7ff" stroke-width="1.2">
      <path d="m17 38 40-23 40 23-40 23Z" fill="url(#top)"/>
      <path d="M17 38 57 61v45L17 83Z" fill="url(#front)"/>
      <path d="M97 38 57 61v45l40-23Z" fill="url(#side)"/>
    </g>
    <g transform="matrix(1 .52 0 1 0 -19)"><g class="eyes" fill="#251653"><rect x="26" y="65" width="5" height="12" rx="2.5"/><rect x="43" y="65" width="5" height="12" rx="2.5"/></g></g>
    <path class="pointer" fill="#faf8ff" stroke="#412b7b" stroke-linejoin="round" stroke-width="2.4" d="m76 66 34 14-13 5 9 14-8 5-9-15-9 11Z"/>
    <path fill="#e0d7ff" d="m101 14 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM13 17l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>`,
}

export function character(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 120 120')
  const figure = document.createElement('span')
  figure.className = 'character'
  figure.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', 'portrait')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = characters[id]
  figure.append(svg)
  if (id === 'grok') {
    const orbit = document.createElement('span')
    orbit.className = 'orbit'
    figure.append(orbit)
  }
  return figure
}
