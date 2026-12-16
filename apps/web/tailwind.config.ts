import type { Config } from 'tailwindcss';

const easing='cubic-bezier(.22,1,.36,1)';
export default {
  content:['./app/**/*.{js,ts,jsx,tsx}'],
  theme:{extend:{
    fontFamily:{sans:['Inter Variable','system-ui','sans-serif'],display:['Manrope Variable','system-ui','sans-serif']},
    keyframes:{
      trace:{from:{clipPath:"inset(0 100% 0 0)"},to:{clipPath:"inset(0)"}},
      dismiss:{to:{opacity:"0",transform:"translateY(6px) scale(.98)"}},
      dim:{to:{opacity:"0"}},
      fold:{to:{opacity:"0",transform:"scaleY(.96)"}},
      reveal:{from:{opacity:'0',transform:'translateY(7px)'},to:{opacity:'1',transform:'none'}},
      fade:{from:{opacity:'0'},to:{opacity:'1'}},
      popup:{from:{opacity:'0',transform:'translateY(9px) scale(.975)'},to:{opacity:'1',transform:'none'}},
      dropdown:{from:{opacity:'0',transform:'scaleY(.95)'},to:{opacity:'1',transform:'none'}},
    },
    animation:{
      trace:"trace 650ms ease-out",
      reveal:'reveal 240ms '+easing,
      fade:'fade 180ms ease-out',
      popup:'popup 230ms '+easing,
      dismiss:'dismiss 140ms ease-in forwards',
      dim:'dim 140ms ease-in forwards',
      dropdown:'dropdown 160ms '+easing,
      fold:'fold 110ms ease-in forwards',
    }
  }},
  plugins:[]
} satisfies Config;
