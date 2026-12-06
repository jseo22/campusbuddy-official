'use client';
import {useEffect,useState} from 'react';
import {PROFILE_KEY,loadProfile} from '@/lib/profile';
// Only local preferences leave this hook; they are never included in search/model requests.
export function useProfileInterests(){
 const [interests,setInterests]=useState<string[]>([]),[registered,setRegistered]=useState(false);
 useEffect(()=>{const refresh=()=>{try{const loaded=loadProfile(localStorage);setRegistered(loaded.status==='valid');setInterests(loaded.status==='valid'?loaded.profile.interests:[]);}catch{setRegistered(false);setInterests([]);}};const storage=(e:StorageEvent)=>{if(e.key===PROFILE_KEY||e.key===null)refresh();};refresh();window.addEventListener('storage',storage);window.addEventListener('focus',refresh);window.addEventListener('campusbuddy:profile-change',refresh);return()=>{window.removeEventListener('storage',storage);window.removeEventListener('focus',refresh);window.removeEventListener('campusbuddy:profile-change',refresh);};},[]);
 return {interests,registered};
}
