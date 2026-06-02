/* global React, ReactDOM, useTweaks, TweaksPanel, TweakSection, TweakSlider, TweakRadio, TweakColor, TweakSelect */

const TUCAN_TWEAKS = /*EDITMODE-BEGIN*/{
  "accent": "#ED6B2C",
  "headingFont": "Fredoka",
  "radius": 28,
  "bgTone": "Crema"
}/*EDITMODE-END*/;

function TucanTweaks(){
  const [t, setTweak] = useTweaks(TUCAN_TWEAKS);
  const root = document.documentElement;

  React.useEffect(function(){
    // Accent (toucan-beak family) drives primary CTAs + eyebrow
    root.style.setProperty('--orange', t.accent);
    // derive a slightly deeper hover shade
    root.style.setProperty('--orange-deep', shade(t.accent, -0.12));
  }, [t.accent]);

  React.useEffect(function(){
    root.style.setProperty('--font-display', "'" + t.headingFont + "', system-ui, sans-serif");
  }, [t.headingFont]);

  React.useEffect(function(){
    root.style.setProperty('--radius-card', t.radius + 'px');
    root.style.setProperty('--radius-sm', Math.round(t.radius * 0.6) + 'px');
  }, [t.radius]);

  React.useEffect(function(){
    const tones = {
      'Crema':       ['#FBF6EC', '#EDF4E4'],
      'Blanco cálido':['#FCFAF5', '#EEF5E7'],
      'Salvia claro':['#F3F7EC', '#E5F0D9']
    };
    const v = tones[t.bgTone] || tones['Crema'];
    root.style.setProperty('--cream', v[0]);
    root.style.setProperty('--sage-50', v[1]);
    document.body.style.background = v[0];
  }, [t.bgTone]);

  return (
    <TweaksPanel title="Tweaks · TucanTon">
      <TweakSection label="Marca" />
      <TweakColor label="Color de acento" value={t.accent}
        options={['#ED6B2C', '#F2A33C', '#E2553E', '#3F8043', '#2FA59C']}
        onChange={(v) => setTweak('accent', v)} />
      <TweakSelect label="Fuente de títulos" value={t.headingFont}
        options={['Fredoka', 'Baloo 2', 'Quicksand', 'Nunito']}
        onChange={(v) => setTweak('headingFont', v)} />
      <TweakSection label="Estilo" />
      <TweakSlider label="Redondez" value={t.radius} min={10} max={40} step={2} unit="px"
        onChange={(v) => setTweak('radius', v)} />
      <TweakRadio label="Tono de fondo" value={t.bgTone}
        options={['Crema', 'Blanco cálido', 'Salvia claro']}
        onChange={(v) => setTweak('bgTone', v)} />
    </TweaksPanel>
  );
}

// lighten/darken a hex color by ratio (-1..1)
function shade(hex, ratio){
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = ratio < 0 ? 0 : 255, p = Math.abs(ratio);
  r = Math.round((f - r) * p + r);
  g = Math.round((f - g) * p + g);
  b = Math.round((f - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

const tweakHost = document.getElementById('tweaks-root');
if (tweakHost) ReactDOM.createRoot(tweakHost).render(<TucanTweaks />);
