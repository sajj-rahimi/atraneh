export const photoId = /^photo-[0-9a-f]{32}$/;
export function mediaUrl(id,size="medium") {
  return "/api/media/"+id+"-"+size+".webp";
}
