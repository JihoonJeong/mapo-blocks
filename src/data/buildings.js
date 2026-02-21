import buildingsData from '../../scenarios/mapo/buildings.json';

export const buildings = buildingsData;

export function getBuilding(type) {
  return buildings.find(b => b.type === type);
}
