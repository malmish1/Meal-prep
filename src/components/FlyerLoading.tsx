import { useEffect, useRef } from "react";

const food = ["🥕", "🍅", "🥦", "🧅", "🥑", "🍳"];
export function FlyerLoading({ message, onCancel }: { message: string; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    else dialog?.setAttribute("open", "");
    return () => { if (dialog?.open && typeof dialog.close === "function") dialog.close(); };
  }, []);
  return <dialog ref={ref} className="flyer-loading" aria-label="Reklamblad bearbetas" aria-modal="true"
    onCancel={event => { event.preventDefault(); onCancel(); }}>
    <div className="flyer-loading-body">
      <div className="chef-orbit" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt=""/>
        <div className="orbit-track">{food.map(emoji => <span key={emoji}>{emoji}</span>)}</div>
      </div>
      <h2>Förbereder veckans kampanjer</h2>
      <p role="status">{message}</p>
      <button className="secondary" type="button" autoFocus onClick={onCancel}>Avbryt uppladdning</button>
    </div>
  </dialog>;
}
