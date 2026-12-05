import type { Metadata } from "next";
import BrowserAITest from "./browser-ai-test";

export const metadata: Metadata = { title: "브라우저 AI 테스트 | CampusBuddy", description: "서비스와 분리된 Transformers.js WASM 추론 테스트" };

export default function AITestPage() { return <BrowserAITest />; }
