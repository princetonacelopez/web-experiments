// Fictional records. Each sleeve is a small SVG drawn on a 100 by 100 grid.
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");

export const sleeves = [
  {
    title: "Low Tide Radio",
    artist: "Mara Quill",
    art: `<path fill="#e9dcc3" d="M0 0h100v100H0z"/><circle cx="50" cy="44" r="25" fill="#e4572e"/>${
      range(7, (i) =>
        `<path d="M0 ${52 + i * 7}q12.5-6 25 0t25 0 25 0 25 0v${i === 6 ? 20 : 4}H0z" fill="#17324d"/>`)
    }`,
  },
  {
    title: "Night Bus North",
    artist: "The Coldwater Set",
    art: `<path fill="#14213d" d="M0 0h100v100H0z"/>${
      range(5, (r) =>
        range(4, (c) =>
          `<rect x="${10 + c * 21}" y="${12 + r * 16}" width="17" height="11" rx="2" fill="${
            [3, 6, 13, 16].includes(r * 4 + c) ? "#fca311" : "#2b3d66"
          }"/>`))
    }`,
  },
  {
    title: "Paper Orchard",
    artist: "Ines Varga",
    art: `<path fill="#f2efe6" d="M0 0h100v100H0z"/>${
      range(9, (i) => {
        const x = 22 + (i % 3) * 28;
        const y = 24 + Math.floor(i / 3) * 27;
        const c = i === 4 ? "#d62839" : "#2d6a4f";
        return `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/><path d="M${x} ${y - 9}q1-5 6-6" stroke="#2f2a25" stroke-width="1.6" fill="none"/>`;
      })
    }`,
  },
  {
    title: "Signal Flags",
    artist: "Harbour Institute",
    art: `<path fill="#f6c90e" d="M0 0h50v50H0z"/><path fill="#1c1c1c" d="M50 0h50v50H50z"/><path fill="#d7263d" d="M0 50h50v50H0z"/><path fill="#1b6ca8" d="M50 50h50v50H50z"/><path fill="#1b6ca8" d="M0 0h50L0 50z"/><path fill="#fff" d="M65 15h20v20H65z"/><path fill="#fff" d="M25 57 43 75 25 93 7 75z"/><path fill="#fff" d="M50 68h50v14H50z"/>`,
  },
  {
    title: "Eleven Quiet Machines",
    artist: "Otto Reyes",
    art: `<path fill="#d8dbe2" d="M0 0h100v100H0z"/>${
      range(11, (i) =>
        `<circle cx="50" cy="50" r="${46 - i * 4}" fill="none" stroke="#22223b" stroke-width="${0.6 + i * 0.22}"/>`)
    }<circle cx="50" cy="50" r="3" fill="#e63946"/>`,
  },
  {
    title: "Monsoon Season",
    artist: "Dela Cruz & Sons",
    art: `<path fill="#0b6e4f" d="M0 0h100v100H0z"/>${
      range(48, (i) => {
        const x = (i % 8) * 13 + (Math.floor(i / 8) % 2) * 6.5;
        const y = Math.floor(i / 8) * 17 + 2;
        return `<path d="M${x + 4} ${y}l-4 11" stroke="${i % 7 === 3 ? "#ffd166" : "#c7f0db"}" stroke-width="2.2" stroke-linecap="round"/>`;
      })
    }`,
  },
  {
    title: "Desert Telephone",
    artist: "June Okafor",
    art: `<path fill="#f3a712" d="M0 0h100v100H0z"/><circle cx="70" cy="28" r="12" fill="#fff4d6"/><path fill="#c8553d" d="M0 68 30 46l26 20 18-12 26 18v28H0z"/><path fill="#6b2737" d="M0 84q30-14 56-2t44-4v22H0z"/><path d="M20 82V40M12 47h16M14 52h12" stroke="#2b1410" stroke-width="1.8"/>`,
  },
  {
    title: "Soft Architecture",
    artist: "Plan B Ensemble",
    art: `<path fill="#e8d5d1" d="M0 0h100v100H0z"/>${
      range(4, (i) =>
        `<path d="M${10 + i * 9} 100V${50 - i * 9 + 9}a${40 - i * 9} ${40 - i * 9} 0 0 1 ${80 - i * 18} 0V100z" fill="${
          ["#9c3848", "#d5896f", "#f0c9a4", "#1e3231"][i]
        }"/>`)
    }`,
  },
  {
    title: "Every Other Tuesday",
    artist: "Club Lamplight",
    art: `<path fill="#3d348b" d="M0 0h100v100H0z"/>${
      range(14, (i) =>
        `<circle cx="${14 + (i % 7) * 12}" cy="${i < 7 ? 40 : 60}" r="4.5" fill="${
          i % 7 === 1 && i < 7 ? "#f7b801" : "#7678ed"
        }"/>`)
    }`,
  },
];
