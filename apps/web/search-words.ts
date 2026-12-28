import type { Plugin } from 'vite';
import { subjects } from './pages.ts';

/**
 * What people may type when they look for a lab, besides the words on its card: things that can be seen in the lab, what its
 * idea is called, and American spellings. The search finds a word by its start, so "quakes" is also found by "quake".
 */
export const SEARCH_WORDS: Record<string, string> = {
  'charged-particle': 'aurora magnetic field electric charge polar spiral solar wind',
  compass: 'magnetic field north pole south pole navigation direction iron',
  motor: 'magnetic field magnetism vehicle ev coil',
  generator: 'windmill energy power renewable electricity current magnet',
  plane: 'aeroplane airplane aircraft storm strike static electricity charge faraday cage',
  gyroscope: 'spinning top iss precession angular momentum rotation satellite',
  pendulum: 'foucault rotation coriolis paris',
  skater: 'ice skating figure skating pirouette angular momentum rotation sport',
  coaster: 'roller coaster rollercoaster theme park gravity g force centripetal',
  freekick: 'football soccer goal curve magnus effect sport kick keeper',
  billiards: 'snooker billiards cue spin collision sport table',
  cat: 'cats animal pet jump angular momentum rotation',
  wing: 'aeroplane airplane aircraft fly flying lift aerodynamics air',
  balloon: 'fly flying buoyancy lift float air height',
  drone: 'quadcopter helicopter rotor fly flying lift',
  sailing: 'sailboat yacht sea water lift keel tacking sport',
  ship: 'boat water sea buoyancy archimedes cargo sink density',
  rainbow: 'rain refraction prism colours colors spectrum sky weather',
  bluesky: 'colours colors scattering rayleigh atmosphere sunrise air',
  mirror: 'reflection image',
  glasses: 'spectacles lenses vision focus myopia short sighted',
  fibre: 'fiber optic optical cable laser total internal reflection signal sea',
  doubleslit: 'quantum wave interference photon',
  siren: 'doppler effect sound pitch police car frequency',
  boom: 'supersonic sound barrier mach shock wave aeroplane airplane aircraft',
  wineglass: 'resonance sound music voice frequency vibration',
  microwave: 'kitchen food cooking standing wave heat',
  wifi: 'wifi wireless internet signal radio wave home',
  gps: 'gps sat nav satellite navigation location position map',
  gas: 'temperature molecules thermos vacuum insulation tea coffee',
  fridge: 'refrigerator freezer cooling heat pump kitchen',
  engine: 'petrol gasoline piston cylinder combustion fuel',
  orbital: 'quantum orbital hydrogen nucleus spectrum lamp',
  reactor: 'nuclear power uranium fission neutrons radiation energy chain reaction',
  diamond: 'graphite crystal carbon',
  snowflake: 'snow ice crystal winter hexagon weather',
  battery: 'lithium charging electricity electric cell',
  fireworks: 'colors rocket explosion flame metal salts chemistry',
  orbit: 'iss gravity satellite rocket spacecraft newton astronaut',
  seasons: 'winter spring autumn fall year daylight weather',
  phases: 'full moon new moon crescent lunar night',
  eclipse: 'solar eclipse lunar eclipse sun',
  tides: 'sea ocean water beach coast gravity high tide low tide',
  slingshot: 'gravity assist spacecraft ulysses planet',
  threebody: 'chaos lagrange points trojans gravity',
  exoplanet: 'exoplanets transit telescope trappist astronomy',
  blackhole: 'gravity relativity einstein event horizon lens astronomy',
  galaxies: 'milky way gravity collision astronomy',
  quake: 'earthquakes seismic waves seismology mantle geology',
  hurricane: 'storm typhoon cyclone wind weather coriolis tropical',
  tsunami: 'wave earthquake ocean water flood beach',
  artery: 'heart blood flow vessel cholesterol medicine doctor',
  dizzy: 'inner ear balance vertigo pilot aeroplane airplane',
  mri: 'magnetic resonance hospital medicine doctor scan head',
  ct: 'x ray xray hospital medicine tomography scan',
};

const ID = 'virtual:search-words';
/** Gives the pages these words for every lab, together with what its card says and the name of its real place. */
export function searchWords(): Plugin {
  return {
    name: 'nablara-search-words',
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    async load(id) {
      if (id !== `\0${ID}`) return null;
      const cards = (await subjects()).flatMap(({ cards }) => cards);
      const words = cards.map(({ id, idea, andThen, place = '' }) => {
        const own = SEARCH_WORDS[id];
        if (!own) throw new Error(`The lab "${id}" needs words in apps/web/search-words.ts`);
        return [id, `${idea} ${andThen} ${place} ${own}`];
      });
      return `export default ${JSON.stringify(Object.fromEntries(words))}`;
    },
  };
}
