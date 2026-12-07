import Link from "next/link";
import {BuddyGrowth} from '@/components/buddy-growth';
export default function BuddyPage(){return <main className="g-page"><Link href="/">← 홈</Link><h1>나의 버디</h1><BuddyGrowth detail/></main>;}
