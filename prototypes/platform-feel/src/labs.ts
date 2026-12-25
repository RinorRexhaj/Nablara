/** The five labs from docs/PRODUCT.md. Only lab 1 exists. */
export interface LabInfo { id: number; name: string; question: string; idea: string; world: string; ready: boolean; plan: [string, string]; note?: string }
export const SUBJECT = 'Physics';
export const LABS: LabInfo[] = [
  { id: 1, name: 'Charged particle', question: 'Why do the northern lights appear near the poles, and almost nowhere else?', idea: 'Steer a particle with a magnet', world: 'The northern lights', ready: true,
    plan: ['Steer a particle through an even magnetic field.', 'Launch it into Earth’s own field and make the sky glow.'] },
  { id: 2, name: 'Gyroscope', question: 'How does a space telescope turn around without burning any fuel?', idea: 'Spin a wheel and push it', world: 'Turning a space telescope', ready: false,
    plan: ['Spin a wheel, push it, and see which way it really goes.', 'Turn a space telescope by spinning the wheels inside it.'] },
  { id: 3, name: 'Lenses and mirrors', question: 'How can a thin piece of glass make a blurry world sharp?', idea: 'Bend light with one lens', world: 'Glasses for short sight', ready: false,
    plan: ['Move one lens and see where the light meets.', 'Find the glasses that make a blurry street sharp.'] },
  { id: 4, name: 'Collisions', question: 'Drop one ball on a row of five. Why does just one fly off the other end?', idea: 'Crash two carts on a track', world: 'A Newton’s cradle', ready: false,
    plan: ['Crash two carts and see what carries on moving.', 'Drop one, two or three balls and predict what flies off.'], note: 'The real-world example is not settled. Curling stones are the other choice.' },
  { id: 5, name: 'Electric field', question: 'Why are you safer from lightning inside a car?', idea: 'Wrap a surface around a charge', world: 'A car in a storm', ready: false,
    plan: ['Wrap a surface around a charge and count what passes through.', 'Charge up a rounded metal shell and look for the field inside.'], note: 'The car will be a simple rounded shell, and the lab will say so.' },
];
export const labUrl = (id: number, part?: string) => `./lab.html?lab=${id}${part ? `&part=${part}` : ''}`;
