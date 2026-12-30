const lengths = [
  {value:'10',name:'10 canciones'},
  {value:'20',name:'20 canciones'},
  {value:'50',name:'50 canciones'},
  {value:'all',name:'Todo el mazo'}
];

export default function RoundLength({value,onChange,remaining}){
  const count=value==='all'?remaining:Math.min(Number(value),remaining);
  return <div className="round-length">
    <label htmlFor="round-length-select">Duración de la partida</label>
    <select id="round-length-select" value={value} onChange={event=>onChange(event.target.value)}>{lengths.map(option=><option key={option.value} value={option.value}>{option.name}</option>)}</select>
    <small>{count===0?'No quedan canciones pendientes.':`Se jugarán ${count} ${count===1?'canción':'canciones'} sin repetir.`}</small>
  </div>;
}
