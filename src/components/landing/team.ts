/**
 * The group members shown in the landing hero, in the order the group gave them.
 * `role` is optional: the card only prints a role line when one is filled in.
 */
export interface Member {
  slug: string;
  name: string;
  /** student ID */
  nim: string;
  role?: string;
  photo: string;
  /** colour behind the cut-out portrait */
  color: string;
  shape: ShapeName;
}

export type ShapeName = 'lobes' | 'arch' | 'drop' | 'scallop';

export const TEAM: Member[] = [
  { slug: 'jauna', name: 'Jauna At Tijani Mamoko', nim: '103012440002', photo: '/team/jauna.webp', color: '#3e4c95', shape: 'lobes' },
  { slug: 'zosa', name: 'Muhammad Zosa Romero', nim: '103012440015', photo: '/team/zosa.webp', color: '#ffb072', shape: 'arch' },
  { slug: 'gavin', name: 'Muhammad Gavin Satrio Prabaswara', nim: '103012440005', photo: '/team/gavin.webp', color: '#f4e07c', shape: 'drop' },
  { slug: 'rakha', name: 'Rakha Anargya Wibowo', nim: '103012440004', photo: '/team/rakha.webp', color: '#4cc0f0', shape: 'scallop' },
];

/**
 * Portrait shapes, drawn in a 100 × 125 box (a 4:5 portrait) and used as CSS masks.
 * lobes   – two rounded squares stacked, pinched at the waist
 * arch    – a round top on a flat base
 * drop    – rounded top corners, a full round bottom
 * scallop – three soft lobes down each side
 */
const PATHS: Record<ShapeName, string> = {
  lobes:
    'M28 0H72A28 28 0 0 1 100 28V40C100 52 92 56 92 62.5C92 69 100 73 100 85V97A28 28 0 0 1 72 125H28A28 28 0 0 1 0 97V85C0 73 8 69 8 62.5C8 56 0 52 0 40V28A28 28 0 0 1 28 0Z',
  arch: 'M0 50A50 50 0 0 1 100 50V125H0Z',
  drop: 'M26 0H74A26 26 0 0 1 100 26V75A50 50 0 0 1 0 75V26A26 26 0 0 1 26 0Z',
  scallop:
    'M22 0H78A22 22 0 0 1 100 22V30C100 38 93 40 93 41.7C93 43.4 100 46 100 54V71C100 79 93 81.6 93 83.3C93 85 100 87 100 95V103A22 22 0 0 1 78 125H22A22 22 0 0 1 0 103V95C0 87 7 85 7 83.3C7 81.6 0 79 0 71V54C0 46 7 43.4 7 41.7C7 40 0 38 0 30V22A22 22 0 0 1 22 0Z',
};

export function shapeMask(shape: ShapeName) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 125" preserveAspectRatio="none"><path d="${PATHS[shape]}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
