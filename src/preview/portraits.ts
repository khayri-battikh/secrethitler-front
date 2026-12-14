// Original vector portraits. The component also accepts a vetted local image URL.
export function portrait(index:number){
  const n=index%5;
  const skin=['#d89468','#a46446','#f1ba89','#764634','#e9aa79'][n];
  const hair=['#382521','#201c1a','#893f28','#1e2021','#544538'][n];
  const coat=['#345861','#873e30','#304055','#374d40','#593142'][n];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#e5c992"/>
    <path d="M0 85L100 15V100H0" fill="#ca9f66"/>
    <path fill="${hair}" d="M18 65Q9 8 50 9Q90 8 82 66L61 79H29Z"/>
    <path fill="${coat}" d="M3 100Q8 76 41 72H60Q92 76 97 100"/>
    <path fill="#fff1d2" d="M33 76L50 99L67 76L50 68Z"/>
    <path fill="${skin}" d="M41 62V76L50 82L59 76V62M25 35Q25 12 50 14Q77 12 75 38L70 56Q50 89 30 56Z"/>
    <path fill="#5a271f" opacity=".19" d="M50 18V46L44 53H50V71Q74 66 75 35Z"/>
    <path fill="${hair}" d="${n%2?'M17 34Q29 -2 65 12Q84 16 79 46L60 23Q44 40 17 34':'M19 54Q3 12 49 6Q93 10 77 53L64 22Q43 33 29 32Z'}"/>
    <path stroke="${hair}" stroke-width="3" d="M32 39L44 38M56 38L68 39"/>
    <circle cx="39" cy="44" r="2"/><circle cx="61" cy="44" r="2"/>
    <path fill="none" stroke="#7d3529" stroke-width="2" d="M43 58Q50 62 57 58"/>
    ${n===1||n===4?'<g stroke="#252820" fill="none" stroke-width="2"><circle cx="38" cy="45" r="8"/><circle cx="62" cy="45" r="8"/><path d="M46 44H54"/></g>':''}
    ${n===3?'<path fill="#271e19" d="M32 59Q50 46 68 59L51 57L48 57Z"/>':''}
    ${n===0||n===3?'<path fill="#2b3734" d="M8 32L19 26L26 5L70 5L81 24L94 28Z"/><path stroke="#b48143" stroke-width="4" d="M21 23L79 20"/>':''}
  </svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
