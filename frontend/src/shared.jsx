import React from 'react';
import { iconPath } from '../../src/web/js/icons.js';
import { cap, RES_ICON, resColor } from '../../src/web/js/state.js';
import { t } from '../../src/web/js/i18n.js';
export function Icon({name, size='', ...props}) {
  return <svg viewBox="0 0 24 24" className={`icon ${size}`} aria-hidden="true" {...props} dangerouslySetInnerHTML={{__html: iconPath(name)}}/>;
}
// Existing SVG-only illustration helpers are trusted application code.
export function Art({html, className='', ...props}) { return <span className={`lq-art ${className}`} {...props} dangerouslySetInnerHTML={{__html:html}}/>; }
export function Progress({value, color}) { return <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><i style={{width:`${value}%`,background:color}}/></div>; }
export function ResourceBar({r,value,req,first}) { const c=cap(); return <div className="res-bar" role="meter" aria-label={t('m_'+r)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><i style={{width:`${Math.min(100,value)}%`,background:resColor(r)}}/>{c<100&&<span className="cap" style={{left:`${c}%`}} data-l={first?`${t('capShort')} ${c}%`:''}/>} {!!req&&<span className="req" style={{left:`${req}%`}} title={`${t('required')} ${req}%`}/>}</div>; }
export function ResourceChip({r,value}) {return <span className={`res-chip ${r} ${value<0?'neg':''}`}><Icon name={RES_ICON[r]}/>{value>0?'+':''}{value} {t('m_'+r)}</span>}
export function Wordmark(){const [failed,setFailed]=React.useState(false);return <div className="lq-wordmark" aria-label="Škoda Auto">{failed?<span>Škoda</span>:<img alt="Škoda" src="https://cdn.skoda-storyboard.com/2023/07/Skoda_Wordmark_RGB_Electric_Green_700cbce9.png" onError={()=>setFailed(true)}/>}</div>}
