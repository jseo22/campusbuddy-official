import type { Metadata } from "next";
import "./globals.css";
import {ServiceNav} from '@/components/service-nav';
import './service-integration.css';
import './redesign.css';
import './brand.css';
import './smart-planner.css';
import './experience.css';
import './engagement.css';
import {GrowthToast} from '@/components/buddy-growth';

export const metadata: Metadata = {
  title: "캠퍼스 버디 | 학교생활의 작은 비서",
  description: "연세대학교 학생을 위한 학사 정보 검색과 준비 플래너. 질문에서 다음 할 일까지 한곳에서.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><ServiceNav/>{children}<GrowthToast/></body></html>;
}
