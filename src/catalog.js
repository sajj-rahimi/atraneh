import { photoId } from "./media.js";
import { products } from "./products.js";

export const initialCatalog = products.map(({id,name,family,mood,description,notes}) =>
  ({id,name,family,mood,description,notes,photo:id,revision:0}));

export function validProduct(entry, opening) {
  const text = (value, max) => typeof value === "string" && value.trim() && value.length <= max && !value.includes("\0");
  const integer = (n,min,max) => Number.isInteger(n) && n >= min && n <= max;
  if (!entry || typeof entry !== "object") return false;
  const {id,name,family,mood,description,notes,photo,revision} = entry;
  const gallery = entry.gallery ?? [photo];
  if (!Array.isArray(gallery) || gallery.length>6 || gallery[0]!==photo ||
      new Set(gallery).size!==gallery.length || !gallery.every(key=>typeof key==="string" &&
        (photoId.test(key) || products.some(p=>p.id===key)))) return false;
  if (!text(id,24) || !/^[a-z][a-z0-9]{1,23}$/.test(id) ||
      ["kit","custom","greenley","constructor","prototype"].includes(id) ||
      !text(name,60) || !text(family,40) || !text(mood,80) || !text(description,700) ||
      !integer(revision,0,2147483646) ||
      !Array.isArray(notes) || notes.length !== 3 || !notes.every(note =>
        Array.isArray(note) && note.length === 3 && text(note[0],32) && integer(note[1],1,100) &&
        typeof note[2] === "string" && /^#[0-9a-f]{6}$/i.test(note[2])) ||
      new Set(notes.map(note => note[0].trim())).size !== 3) return false;
  return opening === undefined || [2,30].every(size =>
    integer(opening?.[size]?.price,1,100000000) && integer(opening?.[size]?.quantity,0,1000000));
}
