import React, {useRef} from "react";

export function Loading({label}) {
  return <div className="loading-bars" role="status">{label}<i/><i/><i/></div>;
}

export function Confirm({label,children,onConfirm,busy}) {
  const ref = useRef(null);
  return <>
    <button type="button" disabled={busy} className="confirm-trigger" onClick={()=>ref.current.showModal()}>{label}</button>
    <dialog ref={ref} className="confirm-box" aria-label={label}>
      <h2>{label}</h2><p>{children}</p>
      <div><button type="button" onClick={()=>ref.current.close()}>انصراف</button>
      <button type="button" className="btn" onClick={()=>{ref.current.close();onConfirm();}}>تأیید</button></div>
    </dialog>
  </>;
}
