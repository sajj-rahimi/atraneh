import { connected } from "./navigation";

function database() {
  return new Promise((resolve,reject)=>{
    const req = indexedDB.open("atraneh-images",1);
    req.onupgradeneeded = () => req.result.createObjectStore("photos");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function restorePhotos() {
  if (connected) return;
  const db = await database();
  await new Promise((resolve,reject)=>{
    const tx = db.transaction("photos");
    const cursor = tx.objectStore("photos").openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      globalThis.atrImages[row.key] = URL.createObjectURL(row.value);
      row.continue();
    };
    tx.oncomplete = resolve;
    tx.onabort = reject;
  });
  db.close();
}

export async function upload(file,token) {
  if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>10485760) throw new Error();
  if (connected) {
    const result = await fetch("/api/media",{method:"POST",body:file,headers:{Authorization:"Session "+token}});
    if (!result.ok) throw new Error();
    return (await result.json()).id;
  }
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    if (image.width*image.height>32000000) throw new Error();
    const ratio = Math.min(1,1600/Math.max(image.width,image.height));
    canvas.width = Math.max(1,Math.round(image.width*ratio));
    canvas.height = Math.max(1,Math.round(image.height*ratio));
    canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
  } finally { image.close(); }
  const blob = await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",0.84));
  if (!blob) throw new Error();
  const id = "photo-"+crypto.randomUUID().replaceAll("-","");
  const db = await database();
  await new Promise((resolve,reject)=>{
    const tx = db.transaction("photos","readwrite");
    tx.objectStore("photos").add(blob,id);
    tx.oncomplete = resolve;
    tx.onabort = reject;
  });
  db.close();
  globalThis.atrImages[id] = URL.createObjectURL(blob);
  return id;
}
