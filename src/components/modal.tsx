'use client';
import {useEffect,useRef,type ReactNode} from 'react';
import {Icon} from './ui';

/** Native dialog keeps focus inside the preview and restores it to its trigger. */
export function Modal({label,onClose,children}:{label:string;onClose:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;const trigger=document.activeElement;const overflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';dialog?.showModal();return()=>{dialog?.close();document.documentElement.style.overflow=overflow;if(trigger instanceof HTMLElement)trigger.focus();};},[]);
 return <dialog ref={ref} className="ui-modal" aria-label={label} onCancel={e=>{e.preventDefault();onClose();}}><button type="button" className="icon-button modal-close" aria-label="준비 목록 닫기" onClick={onClose}><Icon name="close"/></button>{children}</dialog>;
}
