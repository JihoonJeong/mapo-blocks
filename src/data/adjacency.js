import adjData from '../../scenarios/mapo/adjacency.json';

export const adjacency = adjData.adjacency;

export function getNeighbors(blockId) {
  return adjacency[blockId] || [];
}
