import blocksData from '../../scenarios/mapo/blocks.json';

export const blocks = blocksData;

export function getBlock(id) {
  return blocks.find(b => b.id === id);
}

export function getBlocksByDong(dongId) {
  return blocks.filter(b => b.dongId === dongId);
}
