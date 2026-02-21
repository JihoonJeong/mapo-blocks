import dongsData from '../../scenarios/mapo/dongs.json';

export const dongs = dongsData;

export function getDong(id) {
  return dongs.find(d => d.id === id);
}
