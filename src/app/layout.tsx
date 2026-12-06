import type { Metadata } from "next";
import "./globals.css";
import {ServiceNav} from '@/components/service-nav';
import './service-integration.css';
import './redesign.css';

export const metadata: Metadata = {
  title: "CampusBuddy | 연세대 생활의 다음 한 걸음",
  description: "연세대학교 학생을 위한 학사 정보 검색과 준비 플래너. 질문에서 다음 할 일까지 한곳에서.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ko"><body><ServiceNav/>{children}</body></html>;
}
