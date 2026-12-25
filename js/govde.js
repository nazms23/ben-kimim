// 12 matching flat cartoon torsos (inner SVG markup for viewBox="0 0 160 90").
// Same order as AVATARS in js/avatars.js; centred at x=80, neck width 34 from y=0,
// shoulders curve to x=14..146 by y=45, torso extends to y=100; key details in y=14..50.

export const GOVDELER = [
  // 0: Girl with buns — sunny yellow sweater with white Peter Pan collar & coral bow
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#FFD166" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V22 Q80 28 97 22 V0 Z" fill="#FFCCA8" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 15 C52 24 54 34 68 32 Q76 30 80 26 Q84 30 92 32 C106 34 108 24 97 15 Q80 26 63 15 Z" fill="#FFFFFF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M38 54 V100 M122 54 V100 M77 34 L71 47 M83 34 L89 47" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
    '<path d="M80 31 L67 25 Q64 31 67 37 Z M80 31 L93 25 Q96 31 93 37 Z" fill="#FF6B57" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<circle cx="80" cy="31" r="4" fill="#FF6B57" stroke="#102A2E" stroke-width="3.5"/>',
  ].join(''),

  // 1: Bearded guy — denim-blue collared shirt with tan suspenders & brass buckles
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#5B9BD5" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V22 Q80 28 97 22 V0 Z" fill="#E8A87C" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M47 19 H59 V100 H47 Z M101 19 H113 V100 H101 Z" fill="#E8B878" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 15 L55 29 L74 31 L80 24 L86 31 L105 29 L97 15 Q80 24 63 15 Z" fill="#FFFFFF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M80 25 V100 M36 54 V100 M124 54 V100" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
    '<path d="M46 37 H60 V45 H46 Z M100 37 H114 V45 H100 Z" fill="#FFD166" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
  ].join(''),

  // 2: Cat — cream & teal striped Breton tee with coral-red neckerchief
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#FFF7E6"/>',
    '<path d="M23 28 H137 L143 36 H17 Z M14 46 H146 V54 H14 Z M14 64 H146 V72 H14 Z M14 82 H146 V90 H14 Z" fill="#2EC4B6"/>',
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V21 Q80 26 97 21 V0 Z" fill="#F59E3D" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M57 16 Q80 24 103 16 L106 25 L80 44 L54 25 Z" fill="#FF595E" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M77 35 L72 47 M83 35 L88 47" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
    '<circle cx="80" cy="30" r="5" fill="#FF595E" stroke="#102A2E" stroke-width="3.5"/>',
  ].join(''),

  // 3: Frog — tangerine overalls over crisp white tee with gold buttons
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#FFFFFF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V21 Q80 28 97 21 V0 Z" fill="#52B756" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M60 17 Q80 31 100 17" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
    '<path d="M47 19 H59 V34 H101 V19 H113 V52 L126 56 V100 H34 V56 L47 52 Z" fill="#FF9F43" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M62 44 H98 V56 Q80 62 62 56 Z" fill="#FF9F43" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<circle cx="53" cy="38" r="4.2" fill="#FFD166" stroke="#102A2E" stroke-width="3.5"/>',
    '<circle cx="107" cy="38" r="4.2" fill="#FFD166" stroke="#102A2E" stroke-width="3.5"/>',
  ].join(''),

  // 4: Robot — ice-blue chassis with gold collar, shoulder bolts & chest gauge panel
  [
    '<path d="M63 16 C36 16 14 25 14 45 V100 H146 V45 C146 25 124 16 97 16 Z" fill="#8FD3F4" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V19 H97 V0 Z" fill="#7CC6E8" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M55 15 H105 L100 24 H60 Z" fill="#FFD166" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M27 30 H36 V39 H27 Z M124 30 H133 V39 H124 Z" fill="#FFD166" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<rect x="51" y="31" width="58" height="20" rx="6" fill="#EAF7FD" stroke="#102A2E" stroke-width="3.5"/>',
    '<circle cx="63" cy="41" r="4" fill="#FF5C5C" stroke="#102A2E" stroke-width="3"/>',
    '<circle cx="77" cy="41" r="4" fill="#FFD166" stroke="#102A2E" stroke-width="3"/>',
    '<path d="M88 38 H101 M88 44 H101" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
  ].join(''),

  // 5: Astronaut kid — white spacesuit with cyan collar ring, chest control pack & coral harness
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#EDF4F8" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V18 H97 V0 Z" fill="#FFD5B5" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M44 21 L54 18 L59 35 H47 Z M116 21 L106 18 L101 35 H113 Z" fill="#FF6B57" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M55 14 Q80 20 105 14 L103 23 Q80 29 57 23 Z" fill="#45B7D1" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<rect x="54" y="32" width="52" height="20" rx="5" fill="#45B7D1" stroke="#102A2E" stroke-width="3.5"/>',
    '<circle cx="66" cy="42" r="4" fill="#FF6B57" stroke="#102A2E" stroke-width="3"/>',
    '<rect x="76" y="38" width="21" height="8" rx="3" fill="#FFD166" stroke="#102A2E" stroke-width="3"/>',
  ].join(''),

  // 6: Grandma — rose-pink cardigan over cream blouse with pearls & gold pendant
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#F79AC0" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 16 L80 46 L97 16 Z" fill="#FFF6EC" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M80 46 V100 M36 54 V100 M124 54 V100" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
    '<path d="M63 0 V21 Q80 28 97 21 V0 Z" fill="#FAD1BE" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<circle cx="64" cy="21" r="4" fill="#FFFFFF" stroke="#102A2E" stroke-width="3"/>',
    '<circle cx="72" cy="26" r="4" fill="#FFFFFF" stroke="#102A2E" stroke-width="3"/>',
    '<circle cx="80" cy="28" r="4.5" fill="#FFD166" stroke="#102A2E" stroke-width="3"/>',
    '<circle cx="88" cy="26" r="4" fill="#FFFFFF" stroke="#102A2E" stroke-width="3"/>',
    '<circle cx="96" cy="21" r="4" fill="#FFFFFF" stroke="#102A2E" stroke-width="3"/>',
  ].join(''),

  // 7: Panda — coral-red Mandarin-collar jacket with cream trim & gold frog clasps
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#FF6B57" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V18 H97 V0 Z" fill="#FAF8F2" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M58 14 Q80 21 102 14 L104 24 Q80 31 56 24 Z" fill="#FFF4E0" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M74 26 H86 V100 H74 Z" fill="#FFF4E0" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M66 34 H94 M66 46 H94" fill="none" stroke="#102A2E" stroke-width="6.5" stroke-linecap="round"/>',
    '<path d="M66 34 H94 M66 46 H94" fill="none" stroke="#FFD166" stroke-width="3.2" stroke-linecap="round"/>',
    '<circle cx="80" cy="34" r="3.5" fill="#FFD166" stroke="#102A2E" stroke-width="3"/>',
    '<circle cx="80" cy="46" r="3.5" fill="#FFD166" stroke="#102A2E" stroke-width="3"/>',
  ].join(''),

  // 8: Alien — vivid violet sci-fi tunic with hot-pink V-collar & gold star emblem
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#B97CFF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V21 Q80 27 97 21 V0 Z" fill="#6EE7B7" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M56 16 L80 39 L104 16 L112 21 L80 51 L48 21 Z" fill="#FF5DA2" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M22 33 L42 26 L45 34 L25 41 Z M138 33 L118 26 L115 34 L135 41 Z" fill="#FF5DA2" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M80 28 L83 36 L91 39 L83 42 L80 50 L77 42 L69 39 L77 36 Z" fill="#FFD166" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
  ].join(''),

  // 9: Guy with moustache — warm sand blazer with white shirt, crimson tie & pocket square
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#E8D5B5" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 16 L80 58 L97 16 Z" fill="#FFFFFF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V20 Q80 26 97 20 V0 Z" fill="#C9825B" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M74 23 H86 L83 31 H77 Z M77 31 H83 L86 50 L80 57 L74 50 Z" fill="#E63946" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M104 47 L111 40 L118 47 Z" fill="#E63946" stroke="#102A2E" stroke-width="3" stroke-linejoin="round"/>',
    '<path d="M63 16 L51 31 L59 36 L55 43 L80 58 L105 43 L101 36 L109 31 L97 16" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M80 58 V100 M102 47 H120" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
  ].join(''),

  // 10: Fox — spring-green hoodie with cream collar, drawstrings & gold pin
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#7AE582" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M63 0 V21 Q80 26 97 21 V0 Z" fill="#EB5E28" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M52 19 C54 13 66 15 80 24 C94 15 106 13 108 19 C110 29 98 35 80 35 C62 35 50 29 52 19 Z" fill="#FFF4E4" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M72 34 V49 M88 34 V49" fill="none" stroke="#102A2E" stroke-width="6.5" stroke-linecap="round"/>',
    '<path d="M72 34 V49 M88 34 V49" fill="none" stroke="#FFF4E4" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="108" cy="42" r="6" fill="#FFD166" stroke="#102A2E" stroke-width="3.5"/>',
    '<path d="M36 54 V100 M124 54 V100" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
  ].join(''),

  // 11: Ghost — bright aqua-cyan cloak with white ruffled jabot & gold chain clasp
  [
    '<path d="M63 16 C36 18 14 28 14 45 V100 H146 V45 C146 28 124 18 97 16 Z" fill="#56CFE1" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M40 42 Q34 70 36 100 M120 42 Q126 70 124 100" fill="none" stroke="#102A2E" stroke-width="3.5" stroke-linecap="round"/>',
    '<path d="M63 0 V21 Q80 26 97 21 V0 Z" fill="#F2F6FF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M68 23 Q80 28 92 23 L95 36 Q90 42 86 38 Q80 48 74 38 Q70 42 65 36 Z" fill="#FFFFFF" stroke="#102A2E" stroke-width="3.5" stroke-linejoin="round"/>',
    '<path d="M55 26 Q80 33 105 26" fill="none" stroke="#102A2E" stroke-width="6.5" stroke-linecap="round"/>',
    '<path d="M55 26 Q80 33 105 26" fill="none" stroke="#FFD166" stroke-width="3" stroke-linecap="round"/>',
    '<circle cx="80" cy="28" r="5.5" fill="#FFD166" stroke="#102A2E" stroke-width="3.5"/>',
  ].join(''),
];
