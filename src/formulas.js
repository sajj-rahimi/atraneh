export const samples = ["A","B","C"];
export const batchPattern = /^[A-F0-9]{12}$/;
const text = (s,n) => typeof s==="string" && s.trim().length>0 && s.length<=n && !s.includes("\0");
const integer = (n,max)=>Number.isInteger(n) && n>0 && n<=max;
export function sampleCode(profile, sample, batch) {
  return "AT-"+profile.map(v=>v+1).join("")+"-"+sample+(batch?"-"+batch:"");
}

// Percentages use integer hundredths. A full blend is exactly 10,000 points.
export function calculateBlend(lines,ingredients,ml) {
  if(!Array.isArray(lines) || !lines.length || lines.length>32 || !integer(ml,10000)) return null;
  const parts=[];
  let total=0,cost=0;
  for(const line of lines) {
    const material=ingredients.find(i=>i.id===line?.ingredient);
    if(!material || !integer(line.points,10000) || parts.some(p=>p.ingredient===material.id)) return null;
    total+=line.points;
    if(total>10000) return null;
    cost+=material.price*ml*line.points/10000;
    parts.push({ingredient:material.id,points:line.points,ml:ml*line.points/10000});
  }
  return {parts,total,cost:Math.round(cost)};
}

export function libraryEntry(library,input,by) {
  if(!text(input?.name,72)) return null;
  const name=input.name.trim();
  if(input.kind==="ingredient") {
    if(!text(input.lot,48) || !integer(input.price,100000000)) return null;
    return {name,lot:input.lot.trim(),price:input.price,by};
  }
  if(input.kind!=="formula") return null;
  const blend=calculateBlend(input.lines,library.ingredients,input.ml);
  if(blend?.total!==10000) return null;
  const version=library.formulas.filter(f=>f.name===name).length+1;
  if(input.version!==version) return null;
  return {name,version,ml:input.ml,lines:blend.parts.map(({ingredient,points})=>({ingredient,points})),by};
}

export function validSet(ids,formulas) {
  return Array.isArray(ids) && ids.length===3 && new Set(ids).size===3 &&
    ids.every(id=>formulas.some(f=>f.id===id));
}
